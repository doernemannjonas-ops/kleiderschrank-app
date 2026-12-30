import type { CSSProperties } from 'react'
import { fitKey } from '../data/store'
import { NEUTRAL_FIT } from '../domain/fit'
import type { ResolvedLayer } from '../domain/outfit'
import type { Fit } from '../domain/types'
import styles from './OutfitFigure.module.css'

interface Props {
  baseImage: string
  layers: ResolvedLayer[]
  fits: Record<string, Fit>
  label: string
  /** Hebt beim Anpassen ein Teil hervor: alles darüber wird durchscheinend */
  focusGarmentId?: string
}

function transformOf({ variant }: ResolvedLayer, fit: Fit): CSSProperties {
  return {
    transform: `translate(${fit.x * 100}%, ${fit.y * 100}%) scale(${fit.scale})`,
    transformOrigin: `${variant.anchor.x * 100}% ${variant.anchor.y * 100}%`,
  }
}

/** Die Anziehpuppe: Basisbild und deckungsgleiche Ebenen, reine Bildüberlagerung. */
export function OutfitFigure({ baseImage, layers, fits, label, focusGarmentId }: Props) {
  const focus = layers.findIndex((l) => l.garment.id === focusGarmentId)
  return (
    <div className={styles.figure} role="img" aria-label={label}>
      <img src={baseImage} alt="" draggable={false} />
      {layers.map((layer, index) => (
        <img
          key={layer.garment.id}
          data-layer={layer.garment.id}
          data-variant={layer.variant.id}
          className={focus !== -1 && index > focus ? styles.faded : undefined}
          src={layer.variant.image}
          style={transformOf(layer, fits[fitKey(layer.garment.id, layer.variant.id)] ?? NEUTRAL_FIT)}
          alt=""
          draggable={false}
        />
      ))}
    </div>
  )
}
