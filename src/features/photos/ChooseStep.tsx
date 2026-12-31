import { useState } from 'react'
import { goBack } from '../../app/router'
import { Button, FileButton } from '../../components/Button'
import { Field } from '../../components/Field'
import { Segmented } from '../../components/Segmented'
import { TextField } from '../../components/TextField'
import { CATEGORIES, type Category, type Garment } from '../../domain/types'
import styles from './ChooseStep.module.css'
import { variantChoices, type VariantChoice } from './variants'

export interface GarmentForm {
  name: string
  category: Category
  variant: VariantChoice
}

interface Props {
  kind: 'base' | 'garment' | 'variant'
  garment?: Garment
  form: GarmentForm
  onForm: (form: GarmentForm) => void
  onPhoto: (file: File) => Promise<void>
}

const WHOLE_BODY = 'Du musst von Kopf bis Fuß zu sehen sein.'
const UPPER_BODY = 'Kopf und Oberkörper reichen, solange das Teil ganz zu sehen ist.'
const VISIBLE: Record<Category, string> = {
  bottoms: WHOLE_BODY,
  shoes: WHOLE_BODY,
  tops: UPPER_BODY,
  jackets: UPPER_BODY,
  accessories: UPPER_BODY,
}

const TITLE = { base: 'Basisbild', garment: 'Teil hinzufügen', variant: '' }

export function ChooseStep({ kind, garment, form, onForm, onPhoto }: Props) {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')
  const choices = variantChoices(form.category)
  const replaces = garment?.variants.some((v) => v.id === form.variant.id)
  const isIncomplete = kind === 'garment' && !form.name.trim()

  const open = async (file: File) => {
    setState('busy')
    try {
      await onPhoto(file)
    } catch {
      setState('failed')
    }
  }

  return (
    <main className={styles.view}>
      <h1>{garment ? `${garment.name}: Foto` : TITLE[kind]}</h1>

      {kind === 'garment' && (
        <>
          <TextField label="Name" value={form.name} maxLength={80} placeholder="z. B. Blaues Hemd" onChange={(e) => onForm({ ...form, name: e.target.value })} />
          <Field label="Kategorie">
            <Segmented
              wrap
              label="Kategorie"
              options={CATEGORIES}
              value={form.category}
              onChange={(category) => onForm({ ...form, category, variant: variantChoices(category)[0]! })}
            />
          </Field>
        </>
      )}
      {kind !== 'base' && choices.length > 1 && (
        <Field label="Variante">
          <Segmented
            wrap
            label="Variante"
            options={choices}
            value={form.variant.id}
            onChange={(id) => onForm({ ...form, variant: choices.find((c) => c.id === id)! })}
          />
        </Field>
      )}
      {replaces && <p className={styles.hint}>Das vorhandene Foto wird ersetzt.</p>}

      <p className={styles.hint}>
        {kind === 'base'
          ? 'Ein Foto von dir von vorn, von Kopf bis Fuß, vor einer ruhigen Wand.'
          : `Ein Foto, auf dem du das Teil trägst, in derselben Pose wie auf dem Basisbild. ${VISIBLE[form.category]}`}
      </p>

      <div className={styles.actions}>
        <FileButton look="solid" disabled={state === 'busy' || isIncomplete} onFile={(file) => void open(file)}>
          {state === 'busy' ? 'Foto wird vorbereitet …' : 'Foto wählen'}
        </FileButton>
        <FileButton camera disabled={state === 'busy' || isIncomplete} onFile={(file) => void open(file)}>Foto aufnehmen</FileButton>
        <Button look="text" onClick={goBack}>Abbrechen</Button>
      </div>
      <p role="status" className={styles.hint}>
        {state === 'idle' && isIncomplete && 'Gib dem Teil zuerst einen Namen.'}
        {state === 'busy' && 'Beim ersten Mal lädt die Erkennung rund 20 MB.'}
        {state === 'failed' && 'Dieses Bild lässt sich nicht öffnen. Versuche es mit einem JPG oder PNG.'}
      </p>
    </main>
  )
}
