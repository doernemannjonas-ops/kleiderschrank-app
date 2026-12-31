import { useEffect, useState, type FormEvent } from 'react'
import { useAction, useNotice } from '../../app/notices'
import { goBack, navigate, redirect } from '../../app/router'
import { useWardrobe } from '../../app/WardrobeProvider'
import { Button, FileButton } from '../../components/Button'
import { ColorPicker } from '../../components/ColorPicker'
import { Field } from '../../components/Field'
import { Picture } from '../../components/Picture'
import { Segmented, ToggleGroup } from '../../components/Segmented'
import { TextArea, TextField } from '../../components/TextField'
import { useObjectUrl } from '../../components/useObjectUrl'
import { context, fitPhoto, isCutOutAlready, openPhoto, toBlob } from '../../cutout/picture'
import type { StoredPicture } from '../../data/store'
import { colorLabel, suggestColor } from '../../domain/colors'
import { CATEGORIES, CANVAS, SEASONS, type Category, type Garment, type GarmentDetails } from '../../domain/types'
import { CutStep } from '../photos/CutStep'
import type { MaskEditor } from '../photos/maskEditor'
import styles from './GarmentForm.module.css'

/** Größte Kante eines Etikettfotos, damit Kleingedrucktes lesbar bleibt */
const LABEL_SIZE = { width: 1600, height: 1600 }

type FormState = Omit<GarmentDetails, 'category'> & { category: Category | null }

const EMPTY: FormState = {
  name: '', category: null, brand: '', color: '', material: '', size: '', seasons: [], care: '', note: '',
}

const detailsOf = ({ name, category, brand, color, material, size, seasons, care, note }: Garment): FormState => ({
  name, category, brand, color, material, size, seasons, care, note,
})

interface CuttingPhoto {
  photo: HTMLCanvasElement
  cutout?: HTMLCanvasElement
}

interface Props {
  garmentId?: string
  /** Zeigt statt des Formulars das Ausschneiden des Produktfotos */
  isCutting: boolean
}

/** Teil hinzufügen oder bearbeiten. Gespeichert wird erst am Ende, alles auf einmal. */
export function GarmentForm({ garmentId, isCutting }: Props) {
  const { catalog, garments, store, saveGarment } = useWardrobe()
  const garment = garmentId ? catalog.get(garmentId) : undefined
  const { busy, run } = useAction()
  const notify = useNotice()
  const [id] = useState(() => garmentId ?? crypto.randomUUID())
  const [form, setForm] = useState<FormState>(() => (garment ? detailsOf(garment) : EMPTY))
  const [cutting, setCutting] = useState<CuttingPhoto>()
  /** undefined = unverändert, null = entfernt */
  const [product, setProduct] = useState<StoredPicture | null>()
  const [label, setLabel] = useState<Blob | null>()
  const [isSuggested, setSuggested] = useState(false)
  const productUrl = useObjectUrl(product?.cutout)
  const labelUrl = useObjectUrl(label)

  const isMissing = garmentId !== undefined && !garment
  const isLost = isCutting && !cutting
  useEffect(() => {
    if (isMissing) redirect({ view: 'wardrobe' })
    else if (isLost) redirect({ view: 'form', garmentId })
  }, [isMissing, isLost, garmentId])
  if (isMissing || isLost) return null

  const set = (change: Partial<FormState>) => setForm((f) => ({ ...f, ...change }))
  const text = (key: 'name' | 'brand' | 'material' | 'size' | 'care' | 'note', maxLength: number) => ({
    value: form[key],
    maxLength,
    onChange: (e: { target: { value: string } }) => set({ [key]: e.target.value }),
  })
  const known = (key: 'brand' | 'material' | 'size') => [...new Set(garments.map((g) => g[key]).filter(Boolean))].sort()

  const cut = (next: CuttingPhoto) => {
    setCutting(next)
    navigate({ view: 'form', garmentId, isCutting: true })
  }
  const open = async (file: File, use: (photo: HTMLCanvasElement) => void | Promise<void>) => {
    try {
      await use(await openPhoto(file))
    } catch {
      notify('Dieses Bild lässt sich nicht öffnen. Versuche es mit einem JPG oder PNG.')
    }
  }
  const chooseProduct = (file: File) =>
    open(file, (picture) => {
      const photo = fitPhoto(picture, CANVAS)
      cut({ photo, cutout: isCutOutAlready(photo) ? photo : undefined })
    })
  const chooseLabel = (file: File) => open(file, async (picture) => setLabel(await toBlob(fitPhoto(picture, LABEL_SIZE))))
  const correct = () =>
    run(async () => {
      const stored = product ?? (await store.loadProduct(id))
      if (stored) cut({ photo: await openPhoto(stored.photo), cutout: await openPhoto(stored.cutout) })
    })

  const useCutout = async (editor: MaskEditor) => {
    const result = await editor.exportProduct()
    if (!result) return false
    setProduct(result)
    if (!form.color) {
      const canvas = await openPhoto(result.cutout)
      const small = context(fitPhoto(canvas, { width: 160, height: 200 }))
      const color = suggestColor(small.getImageData(0, 0, small.canvas.width, small.canvas.height).data)
      set({ color })
      setSuggested(color !== '')
    }
    goBack()
    return true
  }

  const name = form.name.trim()
  const { category } = form
  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!name || !category) {
      notify(name ? 'Wähle noch eine Kategorie.' : 'Gib dem Teil noch einen Namen.')
      return
    }
    const trimmed = { ...form, name, category, brand: form.brand.trim(), material: form.material.trim(), size: form.size.trim(), care: form.care.trim(), note: form.note.trim() }
    if (!(await run(() => saveGarment({ id, details: trimmed, product, label })))) return
    if (garment) goBack()
    else redirect({ view: 'garment', garmentId: id })
  }

  if (isCutting && cutting)
    return (
      <CutStep photo={cutting.photo} initial={cutting.cutout} subject="product" title="Hintergrund entfernen" saveLabel="Übernehmen" onSave={useCutout} />
    )

  const hasOwnPhoto = product ? true : product === undefined && (garment?.hasProductPhoto ?? false)
  // Ohne eigenes Produktfoto dient das Bild am Körper als Produktbild
  const fallback = product === undefined ? garment?.productImage : null
  const hasLabel = label ? true : label === undefined && Boolean(garment?.labelImage)

  return (
    <form className={styles.form} onSubmit={(e) => void save(e)}>
      <h1>{garment ? 'Teil bearbeiten' : 'Teil hinzufügen'}</h1>

      <section className={styles.photo} aria-label="Produktbild">
        <div className={styles.preview}>
          {productUrl ? <img src={productUrl} alt="Produktbild" /> : fallback ? <Picture image={fallback} alt="Produktbild" /> : <span>Produktbild</span>}
        </div>
        <div className={styles.photoActions}>
          <FileButton look={hasOwnPhoto ? 'outline' : 'solid'} camera onFile={(f) => void chooseProduct(f)}>Foto aufnehmen</FileButton>
          <FileButton onFile={(f) => void chooseProduct(f)}>{hasOwnPhoto ? 'Anderes Bild wählen' : 'Bild wählen'}</FileButton>
          {hasOwnPhoto && (
            <>
              <Button look="text" disabled={busy} onClick={() => void correct()}>Ausschnitt korrigieren</Button>
              <Button look="danger" onClick={() => setProduct(null)}>Produktbild entfernen</Button>
            </>
          )}
          {!hasOwnPhoto && <p className={styles.hint}>Flach hingelegt oder am Bügel, das Teil in der Bildmitte.</p>}
        </div>
      </section>

      <TextField label="Name" placeholder="z. B. Blaues Hemd" enterKeyHint="done" {...text('name', 80)} />
      <Field label="Kategorie">
        <Segmented wrap label="Kategorie" options={CATEGORIES} value={category} onChange={(next) => set({ category: next })} />
      </Field>
      <Field label={isSuggested ? `Farbe (Vorschlag: ${colorLabel(form.color)})` : 'Farbe'}>
        <ColorPicker
          label="Farbe"
          values={[form.color]}
          onToggle={(color) => {
            set({ color: form.color === color ? '' : color })
            setSuggested(false)
          }}
        />
      </Field>
      <div className={styles.pair}>
        <TextField label="Marke" suggestions={known('brand')} {...text('brand', 80)} />
        <TextField label="Größe" suggestions={known('size')} {...text('size', 40)} />
      </div>
      <TextField label="Material" suggestions={known('material')} placeholder="z. B. 100 % Baumwolle" {...text('material', 200)} />
      <Field label="Jahreszeit (ohne Auswahl ganzjährig)">
        <ToggleGroup label="Jahreszeit" options={SEASONS} values={form.seasons} onChange={(seasons) => set({ seasons })} />
      </Field>
      <TextArea label="Pflegehinweise" placeholder="z. B. 30 °C, nicht in den Trockner" {...text('care', 1000)} />
      <Field label="Foto vom Etikett (freiwillig)">
        <div className={styles.labelPhoto}>
          {hasLabel && (labelUrl ? <img src={labelUrl} alt="Etikett" /> : <Picture image={garment?.labelImage ?? null} alt="Etikett" />)}
          <FileButton look="text" camera onFile={(f) => void chooseLabel(f)}>Aufnehmen</FileButton>
          <FileButton look="text" onFile={(f) => void chooseLabel(f)}>Wählen</FileButton>
          {hasLabel && <Button look="danger" onClick={() => setLabel(null)}>Entfernen</Button>}
        </div>
      </Field>
      <TextArea label="Notiz" {...text('note', 2000)} />

      <div className={styles.actions}>
        <Button onClick={goBack}>Abbrechen</Button>
        <Button type="submit" look="solid" disabled={busy}>{busy ? 'Wird gespeichert …' : 'Speichern'}</Button>
      </div>
    </form>
  )
}
