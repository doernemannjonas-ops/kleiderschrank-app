import { Button } from '../../components/Button'
import { ColorPicker } from '../../components/ColorPicker'
import { Dialog } from '../../components/Dialog'
import { Field } from '../../components/Field'
import { ToggleGroup } from '../../components/Segmented'
import { NO_FILTER, type GarmentFilter } from '../../domain/filter'
import { SEASONS, type Garment } from '../../domain/types'
import styles from './FilterDialog.module.css'

interface Props {
  garments: Garment[]
  filter: GarmentFilter
  resultCount: number
  onChange: (change: Partial<GarmentFilter>) => void
  onClose: () => void
}

const { colors, seasons, onlyFavorites } = NO_FILTER

/** Wirkt sofort auf das Raster dahinter. */
export function FilterDialog({ garments, filter, resultCount, onChange, onClose }: Props) {
  const present = [...new Set(garments.map((g) => g.color).filter(Boolean))]
  const toggleColor = (id: string) =>
    onChange({ colors: filter.colors.includes(id) ? filter.colors.filter((c) => c !== id) : [...filter.colors, id] })

  return (
    <Dialog title="Filter" onClose={onClose}>
      <div className={styles.filters}>
        <Field label="Auswahl">
          <ToggleGroup
            label="Auswahl"
            options={[{ id: 'favorites', label: 'Nur Favoriten' }]}
            values={filter.onlyFavorites ? ['favorites'] : []}
            onChange={(values) => onChange({ onlyFavorites: values.length > 0 })}
          />
        </Field>
        <Field label="Jahreszeit">
          <ToggleGroup label="Jahreszeit" options={SEASONS} values={filter.seasons} onChange={(next) => onChange({ seasons: next })} />
        </Field>
        {present.length > 0 && (
          <Field label="Farbe">
            <ColorPicker label="Farbe" options={present} values={filter.colors} onToggle={toggleColor} />
          </Field>
        )}
        <Button look="solid" onClick={onClose}>{resultCount === 1 ? '1 Teil zeigen' : `${resultCount} Teile zeigen`}</Button>
        <Button look="text" onClick={() => onChange({ colors, seasons, onlyFavorites })}>Filter zurücksetzen</Button>
      </div>
    </Dialog>
  )
}
