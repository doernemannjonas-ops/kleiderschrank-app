import { useEffect, useState } from 'react'
import { BASE_TARGET, goBack, leaveSteps, navigate, NEW_TARGET, redirect, type EditorStep } from '../../app/router'
import { useWardrobe } from '../../app/WardrobeProvider'
import { measureBody, type BodyBox } from '../../cutout/parts'
import { openPhoto, placePhoto } from '../../cutout/picture'
import { alignBody, coverPlacement, IDEAL_BODY, isAligned, type Placement } from '../../cutout/placement'
import type { BaseSetup } from '../../data/store'
import { CANVAS, type Category } from '../../domain/types'
import { AlignStep } from './AlignStep'
import { CutStep, type CutResult } from './CutStep'
import { ChooseStep, type GarmentForm } from './ChooseStep'
import { segmentPicture } from './segmentPicture'
import { variantChoices } from './variants'

/** Foto samt Lage der Person darauf */
interface Photo {
  picture: HTMLCanvasElement
  body: BodyBox | null
}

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
  /** Nur die Maske eines gespeicherten Bildes korrigieren */
  const isCorrection = step === 'ausschneiden' && (isBase || variantId !== undefined)

  const [form, setForm] = useState<GarmentForm>(() => {
    const category: Category = garment?.category ?? 'tops'
    const choices = variantChoices(category)
    const missing = choices.find((c) => !garment?.variants.some((v) => v.id === c.id))
    return { name: garment?.name ?? '', category, variant: missing ?? choices[0]! }
  })
  const [baseSetup, setBaseSetup] = useState<BaseSetup | null>()
  const [photo, setPhoto] = useState<Photo>()
  const [placement, setPlacement] = useState<Placement>()
  const [prepared, setPrepared] = useState<Prepared>()

  const { loadBaseSetup, loadPicture } = wardrobe
  useEffect(() => {
    void loadBaseSetup().then((setup) => {
      // Kleidung wird am Basisbild ausgerichtet, ohne geht es nicht
      if (!setup && !isBase) redirect({ view: 'photos' })
      else setBaseSetup(setup)
    })
  }, [loadBaseSetup, isBase])

  // Korrektur: gespeichertes Foto und Ausschnitt öffnen
  useEffect(() => {
    if (!isCorrection || prepared || photo) return
    void loadPicture(isBase ? undefined : garmentId, variantId).then(async (stored) => {
      if (!stored) return redirect({ view: 'photos' })
      setPrepared({ photo: await openPhoto(stored.photo), cutout: await openPhoto(stored.cutout) })
    })
  }, [isCorrection, prepared, photo, isBase, garmentId, variantId, loadPicture])

  // Nach dem Neuladen fehlen die Zwischenstände: von vorn beginnen
  const isLost = (step === 'ausrichten' && !photo) || (step === 'ausschneiden' && !prepared && !isCorrection)
  useEffect(() => {
    if (isLost) redirect({ view: 'editor', target, step: 'foto' })
  }, [isLost, target])

  if (isLost || baseSetup === undefined) return null

  const choose = async (file: File) => {
    const picture = await openPhoto(file)
    const body = await locateBody(picture)
    setPhoto({ picture, body })
    setPlacement(!isBase && isSameSetup({ picture, body }) ? baseSetup!.placement : automatic({ picture, body }))
    navigate({ view: 'editor', target, step: 'ausrichten' })
  }

  /** Foto vom selben Standort wie das Basisbild? Dann passt dessen Platzierung genauer als jede Messung. */
  function isSameSetup({ picture, body }: Photo): boolean {
    if (!baseSetup) return false
    const { photoSize, placement: basePlacement, body: baseBody } = baseSetup
    if (photoSize.width !== picture.width || photoSize.height !== picture.height) return false
    return !body || !baseBody || isAligned(picture, body, basePlacement, baseBody)
  }

  /** Stellt Kopf und Füße dorthin, wo sie auf dem Basisbild sind. */
  function automatic({ picture, body }: Photo): Placement {
    const goal = isBase ? IDEAL_BODY : (baseSetup?.body ?? IDEAL_BODY)
    return body ? alignBody(picture, body, goal) : coverPlacement(picture)
  }

  const cut = () => {
    setPrepared({ photo: placePhoto(photo!.picture, placement!) })
    navigate({ view: 'editor', target, step: 'ausschneiden' })
  }

  const save = async (result: CutResult) => {
    const stored = { photo: result.photo, cutout: result.cutout }
    if (isBase) {
      const setup: BaseSetup = photo
        ? { photoSize: { width: photo.picture.width, height: photo.picture.height }, placement: placement!, body: result.body }
        : baseSetup!
      await wardrobe.saveBase(stored, setup)
      return photo ? leaveSteps(3) : goBack()
    }
    const known = garment?.variants.find((v) => v.id === variantId)
    const choice = known ?? form.variant
    await wardrobe.saveVariant(
      {
        ...stored,
        product: result.product,
        garment: {
          id: garment?.id ?? crypto.randomUUID(),
          name: garment?.name ?? form.name.trim(),
          category: garment?.category ?? form.category,
        },
        variant: { id: choice.id, label: choice.label, tucked: choice.tucked ?? false, anchor: result.anchor },
      },
      photo !== undefined,
    )
    if (photo) leaveSteps(3, { view: 'dress' })
    else goBack()
  }

  if (step === 'ausrichten' && photo && placement)
    return (
      <AlignStep
        photo={photo.picture}
        placement={placement}
        baseImage={isBase ? undefined : wardrobe.base.image}
        onChange={(change) => setPlacement((p) => p && change(p))}
        onAutomatic={() => setPlacement(automatic(photo))}
        onDone={cut}
      />
    )
  if (step === 'ausschneiden')
    return prepared ? (
      <CutStep
        photo={prepared.photo}
        initial={prepared.cutout}
        subject={isBase ? 'person' : (garment?.category ?? form.category)}
        title={isBase ? 'Hintergrund entfernen' : `${garment?.name ?? form.name} ausschneiden`}
        baseImage={isBase ? undefined : wardrobe.base.image}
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
