import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import { NEUTRAL_FIT } from '../domain/fit'
import type { Fit, Outfit } from '../domain/types'
import { deviceCache } from './deviceCache'
import type { Pictures } from './pictures'
import {
  allPaths, garmentPaths, NO_ROWS, toWardrobe, variantPaths,
  type BaseRow, type GarmentRow, type OutfitRow, type Rows, type VariantRow,
} from './rows'
import type { BaseSetup, GarmentChange, NewVariant, StoredPicture, VariantFiles, Wardrobe, WardrobeStore } from './store'
import { BUCKET } from './supabase'

const SNAPSHOT = 'stand'
const FILE_TYPES: Record<string, string> = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' }

/** Liefert das Ergebnis oder wirft, statt Fehler nebenbei zurückzugeben. */
async function ask<T>(request: PromiseLike<{ data: T | null; error: PostgrestError | null }>): Promise<T> {
  const { data, error } = await request
  if (error) throw error
  return data as T
}

const replace = <T>(rows: T[], next: T, same: (row: T) => boolean) => [next, ...rows.filter((row) => !same(row))]

/**
 * Speicher im eigenen Konto. Reihenfolge bei Bildern: erst hochladen, dann eintragen, dann alte
 * löschen. Bricht etwas ab, bleibt so immer der vorherige Stand gültig.
 */
export class CloudStore implements WardrobeStore {
  private readonly client: SupabaseClient
  private readonly userId: string
  private readonly pictures: Pictures
  private rows: Rows = NO_ROWS
  /** Zählt eigene Änderungen, damit ein älterer Abruf sie nicht überschreibt */
  private revision = 0

  constructor(client: SupabaseClient, userId: string, pictures: Pictures) {
    this.client = client
    this.userId = userId
    this.pictures = pictures
  }

  async restore(): Promise<Wardrobe | null> {
    const rows = await deviceCache.read<Rows>('state', SNAPSHOT).catch(() => undefined)
    if (!rows) return null
    this.rows = rows
    return toWardrobe(rows)
  }

  async refresh(): Promise<Wardrobe> {
    const started = this.revision
    const { client } = this
    const [garments, variants, base, outfits] = await Promise.all([
      ask<GarmentRow[]>(client.from('garments').select()),
      ask<VariantRow[]>(client.from('garment_variants').select()),
      ask<BaseRow | null>(client.from('base_pictures').select().maybeSingle()),
      ask<OutfitRow[]>(client.from('outfits').select()),
    ])
    if (started !== this.revision) return toWardrobe(this.rows)
    const next = await this.update({ garments, variants, base, outfits })
    void this.pictures.keepOnly(allPaths(this.rows)).catch(() => null)
    return next
  }

  async saveGarment({ id, details, product, label, favorite, createdAt }: GarmentChange): Promise<Wardrobe> {
    const old = this.rows.garments.find((g) => g.id === id)
    const files = await this.upload(`teile/${id}`, {
      product_path: product?.cutout,
      product_photo_path: product?.photo,
      label_path: label ?? undefined,
    })
    const row = await this.commit<GarmentRow>(files, 'garments', 'id', {
      id,
      ...details,
      ...(product === null && { product_path: null, product_photo_path: null }),
      ...(label === null && { label_path: null }),
      ...files,
      ...(favorite !== undefined && { favorite }),
      ...(createdAt && { created_at: createdAt }),
    })
    const next = await this.update({ garments: replace(this.rows.garments, row, (g) => g.id === id) })
    if (old) this.discard(garmentPaths(old), garmentPaths(row))
    return next
  }

  async saveFavorite(id: string, favorite: boolean): Promise<Wardrobe> {
    await ask(this.client.from('garments').update({ favorite }).eq('id', id))
    return this.update({ garments: this.rows.garments.map((g) => (g.id === id ? { ...g, favorite } : g)) })
  }

  async deleteGarment(id: string): Promise<Wardrobe> {
    await ask(this.client.from('garments').delete().eq('id', id))
    const { garments, variants } = this.rows
    const paths = [
      ...garments.filter((g) => g.id === id).flatMap(garmentPaths),
      ...variants.filter((v) => v.garment_id === id).flatMap(variantPaths),
    ]
    const next = await this.update({ garments: garments.filter((g) => g.id !== id), variants: variants.filter((v) => v.garment_id !== id) })
    this.discard(paths)
    return next
  }

  async saveVariant({ garment, variant, photo, cutout, product, layer, fit }: NewVariant): Promise<Wardrobe> {
    if (!this.rows.garments.some((g) => g.id === garment.id)) {
      const row = await ask<GarmentRow>(this.client.from('garments').insert(garment).select().single())
      await this.update({ garments: [row, ...this.rows.garments] })
    }
    const isThis = (v: VariantRow) => v.garment_id === garment.id && v.id === variant.id
    const old = this.rows.variants.find(isThis)
    const files = await this.upload(`teile/${garment.id}`, {
      photo_path: photo, cutout_path: cutout, product_path: product, layer_path: layer,
    })
    const row = await this.commit<VariantRow>(files, 'garment_variants', 'garment_id,id', {
      garment_id: garment.id,
      id: variant.id,
      label: variant.label,
      tucked: variant.tucked,
      anchor_x: variant.anchor.x,
      anchor_y: variant.anchor.y,
      layer_path: null,
      ...files,
      ...(fit && fitColumns(fit)),
    })
    const next = await this.update({ variants: replace(this.rows.variants, row, isThis) })
    if (old) this.discard(variantPaths(old))
    return next
  }

  async saveFit(garmentId: string, variantId: string, fit: Fit): Promise<Wardrobe> {
    const columns = fitColumns(fit)
    await ask(this.client.from('garment_variants').update(columns).eq('garment_id', garmentId).eq('id', variantId))
    return this.update({
      variants: this.rows.variants.map((v) => (v.garment_id === garmentId && v.id === variantId ? { ...v, ...columns } : v)),
    })
  }

  async deleteVariant(garmentId: string, variantId: string): Promise<Wardrobe> {
    await ask(this.client.from('garment_variants').delete().eq('garment_id', garmentId).eq('id', variantId))
    const isThis = (v: VariantRow) => v.garment_id === garmentId && v.id === variantId
    const paths = this.rows.variants.filter(isThis).flatMap(variantPaths)
    const next = await this.update({ variants: this.rows.variants.filter((v) => !isThis(v)) })
    this.discard(paths)
    return next
  }

  async saveBase({ photo, cutout }: StoredPicture, setup: BaseSetup): Promise<Wardrobe> {
    const old = this.rows.base
    const files = await this.upload('basis', { photo_path: photo, cutout_path: cutout })
    const base = await this.commit<BaseRow>(files, 'base_pictures', 'user_id', {
      user_id: this.userId, ...files, setup, updated_at: new Date().toISOString(),
    })
    const next = await this.update({ base })
    if (old) this.discard([old.photo_path, old.cutout_path])
    return next
  }

  async saveOutfit({ id, name, layers, updatedAt }: Outfit): Promise<Wardrobe> {
    const row = await ask<OutfitRow>(
      this.client.from('outfits').upsert({ id, name, layers, updated_at: updatedAt }).select().single(),
    )
    return this.update({ outfits: replace(this.rows.outfits, row, (o) => o.id === id) })
  }

  async deleteOutfit(id: string): Promise<Wardrobe> {
    await ask(this.client.from('outfits').delete().eq('id', id))
    return this.update({ outfits: this.rows.outfits.filter((o) => o.id !== id) })
  }

  async loadPicture(garmentId?: string, variantId?: string): Promise<StoredPicture | null> {
    const row = garmentId ? this.rows.variants.find((v) => v.garment_id === garmentId && v.id === variantId) : this.rows.base
    return row ? this.pair(row.photo_path, row.cutout_path) : null
  }

  async loadVariant(garmentId: string, variantId: string): Promise<VariantFiles> {
    const row = this.rows.variants.find((v) => v.garment_id === garmentId && v.id === variantId)!
    const [picture, product, layer] = await Promise.all([
      this.pair(row.photo_path, row.cutout_path),
      this.pictures.blob(row.product_path),
      row.layer_path ? this.pictures.blob(row.layer_path) : undefined,
    ])
    return { ...picture, product, layer }
  }

  async loadProduct(garmentId: string): Promise<StoredPicture | null> {
    const row = this.rows.garments.find((g) => g.id === garmentId)
    return row?.product_path && row.product_photo_path ? this.pair(row.product_photo_path, row.product_path) : null
  }

  async loadLabel(garmentId: string): Promise<Blob | null> {
    const path = this.rows.garments.find((g) => g.id === garmentId)?.label_path
    return path ? this.pictures.blob(path) : null
  }

  private async pair(photoPath: string, cutoutPath: string): Promise<StoredPicture> {
    const [photo, cutout] = await Promise.all([this.pictures.blob(photoPath), this.pictures.blob(cutoutPath)])
    return { photo, cutout }
  }

  /** Lädt Bilder unter neuen Pfaden hoch und liefert die Pfade unter denselben Schlüsseln. */
  private async upload<Key extends string>(folder: string, files: Record<Key, Blob | undefined>): Promise<Partial<Record<Key, string>>> {
    const jobs = (Object.entries(files) as [Key, Blob | undefined][]).flatMap(([key, blob]) => {
      if (!blob) return []
      const path = `${this.userId}/${folder}/${crypto.randomUUID()}.${FILE_TYPES[blob.type] ?? 'webp'}`
      return [{ key, path, blob }]
    })
    const results = await Promise.all(
      jobs.map(({ path, blob }) =>
        this.client.storage.from(BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '31536000' }),
      ),
    )
    const failed = results.find((r) => r.error)
    if (failed) {
      this.discard(jobs.map((j) => j.path))
      throw failed.error
    }
    await Promise.all(jobs.map(({ path, blob }) => this.pictures.keep(path, blob)))
    return Object.fromEntries(jobs.map(({ key, path }) => [key, path])) as Partial<Record<Key, string>>
  }

  /** Trägt hochgeladene Bilder ein. Klappt das nicht, verschwinden auch die Bilder wieder. */
  private async commit<Row>(files: Partial<Record<string, string>>, table: string, onConflict: string, values: object): Promise<Row> {
    try {
      return await ask<Row>(this.client.from(table).upsert(values, { onConflict }).select().single())
    } catch (error) {
      this.discard(Object.values(files).filter((path) => path !== undefined))
      throw error
    }
  }

  /** Löscht Bilder, die nicht mehr gebraucht werden. Ein Fehlschlag hier stört niemanden. */
  private discard(paths: string[], except: string[] = []) {
    const old = paths.filter((path) => !except.includes(path))
    if (old.length > 0) void this.client.storage.from(BUCKET).remove(old).catch(() => null)
  }

  private async update(change: Partial<Rows>): Promise<Wardrobe> {
    this.revision++
    this.rows = { ...this.rows, ...change }
    await deviceCache.write('state', SNAPSHOT, this.rows).catch(() => null) // die Kopie ist nur Komfort
    return toWardrobe(this.rows)
  }
}

const fitColumns = (fit: Fit = NEUTRAL_FIT) => ({ fit_x: fit.x, fit_y: fit.y, fit_scale: fit.scale })
