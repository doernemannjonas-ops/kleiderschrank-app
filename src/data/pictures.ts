import type { SupabaseClient } from '@supabase/supabase-js'
import type { ImageRef } from '../domain/types'
import { deviceCache } from './deviceCache'
import { BUCKET } from './supabase'

/** So lange gilt eine signierte Adresse, in Sekunden. Sie wird sofort benutzt. */
const VALID = 60
/** Nach dieser Zeit in ms werden gesammelte Anfragen gemeinsam signiert. */
const COLLECT = 15

interface Request {
  path: string
  resolve: (blob: Blob) => void
  reject: (error: unknown) => void
}

/** Mitgelieferte Bilder haben eine fertige Adresse, eigene nur einen Pfad im Speicher. */
const isAddress = (ref: ImageRef) => /^(\/|https?:|blob:|data:)/.test(ref)

/**
 * Lädt Bilder aus dem privaten Speicher: erst aus der Kopie auf dem Gerät, sonst über kurz
 * gültige signierte Adressen. Bilder werden nie überschrieben, ein Pfad zeigt also immer dasselbe.
 */
export class Pictures {
  private readonly client: SupabaseClient
  private readonly urls = new Map<string, string>()
  private readonly loading = new Map<string, Promise<string>>()
  private queue: Request[] = []

  constructor(client: SupabaseClient) {
    this.client = client
  }

  /** Adresse zum Anzeigen, falls das Bild schon da ist */
  peek(ref: ImageRef): string | undefined {
    return isAddress(ref) ? ref : this.urls.get(ref)
  }

  load(ref: ImageRef): Promise<string> {
    const known = this.peek(ref)
    if (known) return Promise.resolve(known)
    let job = this.loading.get(ref)
    if (!job) {
      job = this.blob(ref)
        .then((blob) => this.show(ref, blob))
        .finally(() => this.loading.delete(ref))
      this.loading.set(ref, job)
    }
    return job
  }

  async blob(path: string): Promise<Blob> {
    const stored = await deviceCache.read<Blob>('pictures', path).catch(() => undefined)
    if (stored) return stored
    const blob = await this.download(path)
    void deviceCache.write('pictures', path, blob).catch(() => null) // ohne Kopie geht es auch
    return blob
  }

  /** Merkt sich ein gerade hochgeladenes Bild. */
  async keep(path: string, blob: Blob) {
    this.show(path, blob)
    await deviceCache.write('pictures', path, blob).catch(() => null)
  }

  /** Räumt Kopien weg, die zu keinem Teil mehr gehören. */
  async keepOnly(paths: Set<string>) {
    const old = (await deviceCache.keys('pictures')).filter((path) => !paths.has(path))
    if (old.length > 0) await deviceCache.remove('pictures', old)
  }

  private show(path: string, blob: Blob): string {
    const url = this.urls.get(path) ?? URL.createObjectURL(blob)
    this.urls.set(path, url)
    return url
  }

  private download(path: string): Promise<Blob> {
    return new Promise((resolve, reject) => {
      if (this.queue.length === 0) setTimeout(() => void this.flush(), COLLECT)
      this.queue.push({ path, resolve, reject })
    })
  }

  private async flush() {
    const requests = this.queue
    this.queue = []
    const { data, error } = await this.client.storage.from(BUCKET).createSignedUrls(requests.map((r) => r.path), VALID)
    requests.forEach(({ path, resolve, reject }) => {
      const url = data?.find((entry) => entry.path === path)?.signedUrl
      if (!url) return reject(error ?? new Error(`Bild fehlt: ${path}`))
      fetch(url)
        .then((response) => (response.ok ? response.blob() : Promise.reject(new Error(`Bild nicht ladbar: ${response.status}`))))
        .then(resolve, reject)
    })
  }
}
