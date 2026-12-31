import { useEffect, useState } from 'react'
import { BASE_TARGET, goBack, leaveSteps, navigate, NEW_TARGET, redirect, type EditorStep } from '../../app/router'
import { useAction } from '../../app/notices'
import { useWardrobe } from '../../app/WardrobeProvider'
import { measureBody, type BodyBox } from '../../cutout/parts'
import { openPhoto, placePhoto } from '../../cutout/picture'
import { alignBody, coverPlacement, IDEAL_BODY, isAligned, isNear, type Placement } from '../../cutout/placement'
import { NEUTRAL_FIT } from '../../domain/fit'
import { CANVAS, type Category } from '../../domain/types'
import { alignByHead } from './alignByHead'
import { AlignStep } from './AlignStep'
import { CutStep } from './CutStep'
import type { MaskEditor } from './maskEditor'
import { ChooseStep, type GarmentForm } from './ChooseStep'
import { segmentPicture } from './segmentPicture'
import { variantChoices } from './variants'

interface Photo {
  picture: HTMLCanvasElement
  /** Vorschlag der App für die Lage */
  automatic: Placement
  /** Füße nicht im Bild, etwa bei einem Oberkörperfoto */
  isCropped: boolean
}

/** Reicht die Person tiefer (Anteil der Fotohöhe), ist sie unten abgeschnitten. */
const FEET_VISIBLE = 0.985

/** Ausgangspunkt fürs Ausschneiden: das zugeschnittene Foto, bei Korrekturen mit vorhandenem Ausschnitt */
interface Prepared {
  photo: HTMLCanvasElement
  cutout?: HTMLCanvasElement
}

/** Führt durch Auswählen, Ausrichten und Ausschneiden, für das Basisbild wie für Kleidung. */
export function EditorView({ target, step }: { target: string; step: EditorStep }) {
  const wardrobe = useWardrobe()
  const isBase = target === BASE_TARGET
  const [garmentId, variantId] = target.split('~')
  const garment = wardrobe.catalog.get(garmentId ?? '')
  const known = garment?.variants.find((v) => v.id === variantId)
  /** Nur die Maske eines gespeicherten Bildes korrigieren */
  const isCorrection = step === 'ausschneiden' && (isBase || variantId !== undefined)

  const [form, setForm] = useState<GarmentForm>(() => {
    const category: Category = garment?.category ?? 'tops'
    const choices = variantChoices(category)
    const missing = choices.find((c) => !garment?.variants.some((v) => v.id === c.id))
    return { name: garment?.name ?? '', category, variant: missing ?? choices[0]! }
  })
  const variant = known ?? form.variant
  const isTucked = !isBase && (variant.tucked ?? false)
  const [photo, setPhoto] = useState<Photo>()
  const [placement, setPlacement] = useState<Placement>()
  const [prepared, setPrepared] = useState<Prepared>()

  const { baseSetup, store } = wardrobe
  const { run } = useAction()
  // Kleidung wird am Basisbild ausgerichtet, ohne geht es nicht
  const isMissingBase = !baseSetup && !isBase
  useEffect(() => {
    if (isMissingBase) redirect({ view: 'settings' })
  }, [isMissingBase])

  // Korrektur: gespeichertes Foto und Ausschnitt öffnen
  useEffect(() => {
    if (!isCorrection || prepared || photo) return
    let active = true
    void run(async () => {
      const stored = await store.loadPicture(isBase ? undefined : garmentId, variantId)
      if (!stored) return redirect({ view: 'wardrobe' })
      const next = { photo: await openPhoto(stored.photo), cutout: await openPhoto(stored.cutout) }
      if (active) setPrepared(next)
    }).then((ok) => ok || goBack())
    return () => {
      active = false
    }
    // eslint-disable-next-line -- run wechselt bei jedem Zeichnen, geladen wird nur einmal
  }, [isCorrection, isBase, garmentId, variantId, store])

  // Nach dem Neuladen fehlen die Zwischenstände: von vorn beginnen
  const isLost = (step === 'ausrichten' && !photo) || (step === 'ausschneiden' && !prepared && !isCorrection)
  useEffect(() => {
    if (isLost) redirect({ view: 'editor', target, step: 'foto' })
  }, [isLost, target])

  if (isLost || isMissingBase) return null

  const choose = async (file: File) => {
    const picture = await openPhoto(file)
    const body = await locateBody(picture)
    const isCropped = !isBase && body !== null && body.bottom > FEET_VISIBLE
    const byHead = isCropped ? await matchBaseHead(picture) : null
    const automatic = byHead ?? (body ? alignBody(picture, body, goal) : coverPlacement(picture))
    setPhoto({ picture, automatic, isCropped })
    setPlacement(!isBase && isSameSetup(picture, body, byHead) ? baseSetup!.placement : automatic)
    navigate({ view: 'editor', target, step: 'ausrichten' })
  }

  /** Hierhin gehören Kopf und Füße. */
  const goal = isBase ? IDEAL_BODY : (baseSetup?.body ?? IDEAL_BODY)

  /** Foto vom selben Standort wie das Basisbild? Dann passt dessen Platzierung genauer als jede Messung. */
  function isSameSetup(picture: HTMLCanvasElement, body: BodyBox | null, byHead: Placement | null): boolean {
    if (!baseSetup) return false
    const { photoSize, placement: basePlacement } = baseSetup
    if (photoSize.width !== picture.width || photoSize.height !== picture.height) return false
    if (byHead) return isNear(picture, byHead, basePlacement)
    return !body || !baseSetup.body || isAligned(picture, body, basePlacement, baseSetup.body)
  }

  /** Ohne Füße auf dem Foto richtet sich die Lage nach dem Kopf auf dem Basisbild. */
  async function matchBaseHead(picture: HTMLCanvasElement): Promise<Placement | null> {
    const stored = await store.loadPicture()
    return stored && alignByHead(picture, await openPhoto(stored.photo)).catch(() => null)
  }

  const cut = () => {
    setPrepared({ photo: placePhoto(photo!.picture, placement!) })
    navigate({ view: 'editor', target, step: 'ausschneiden' })
  }

  const save = async (editor: MaskEditor) => {
    const result = await editor.export()
    if (!result) return false
    const { photo: picture, cutout, product, layer, anchor, body } = result
    if (isBase)
      await wardrobe.saveBase(
        { photo: picture, cutout },
        photo
          ? { photoSize: { width: photo.picture.width, height: photo.picture.height }, placement: placement!, body }
          : baseSetup!,
      )
    else
      await wardrobe.saveVariant({
        photo: picture, cutout, product, layer,
        garment: {
          id: garment?.id ?? crypto.randomUUID(),
          name: garment?.name ?? form.name.trim(),
          category: garment?.category ?? form.category,
        },
        variant: { id: variant.id, label: variant.label, tucked: isTucked, anchor },
        // Ein neues Foto wurde frisch ausgerichtet, die alte Passform gilt dafür nicht mehr
        fit: photo ? NEUTRAL_FIT : undefined,
      })
    if (photo) leaveSteps(3)
    else goBack()
    return true
  }

  if (step === 'ausrichten' && photo && placement)
    return (
      <AlignStep
        photo={photo.picture}
        placement={placement}
        baseImage={isBase ? undefined : wardrobe.base.image}
        onChange={(change) => setPlacement((p) => p && change(p))}
        isCropped={photo.isCropped}
        onAutomatic={() => setPlacement(photo.automatic)}
        onDone={cut}
      />
    )
  if (step === 'ausschneiden')
    return prepared ? (
      <CutStep
        photo={prepared.photo}
        initial={prepared.cutout}
        subject={isBase ? 'person' : (garment?.category ?? form.category)}
        tucked={isTucked}
        title={isBase ? 'Hintergrund entfernen' : `${garment?.name ?? form.name} ausschneiden`}
        baseImage={isBase ? undefined : wardrobe.base.image}
        reference={isBase ? undefined : baseSetup?.body}
        onSave={save}
      />
    ) : null
  return (
    <ChooseStep
      kind={isBase ? 'base' : garment ? 'variant' : 'garment'}
      garment={target === NEW_TARGET ? undefined : garment}
      form={form}
      onForm={setForm}
      onPhoto={choose}
    />
  )
}

/** Lage der Person als Anteil des Fotos. Klappt das nicht, richtet man von Hand aus. */
async function locateBody(picture: HTMLCanvasElement): Promise<BodyBox | null> {
  const scale = Math.min(CANVAS.width / picture.width, CANVAS.height / picture.height)
  const found = await segmentPicture(placePhoto(picture, { x: 0, y: 0, scale })).then(measureBody, () => null)
  if (!found) return null
  const x = CANVAS.width / (picture.width * scale)
  const y = CANVAS.height / (picture.height * scale)
  return { top: found.top * y, bottom: found.bottom * y, headX: found.headX * x }
}
