import type { CSSProperties } from 'react'
import type { ResolvedLayer } from '../domain/outfit'
import type { ImageRef } from '../domain/types'
import { Picture } from './Picture'
import styles from './OutfitFigure.module.css'

interface Props {
  baseImage: ImageRef
  layers: ResolvedLayer[]
  label: string
  /** Hebt beim Anpassen ein Teil hervor: alles darüber wird durchscheinend */
  focusGarmentId?: string
}

function transformOf({ variant: { fit, anchor } }: ResolvedLayer): CSSProperties {
  return {
    transform: `translate(${fit.x * 100}%, ${fit.y * 100}%) scale(${fit.scale})`,
    transformOrigin: `${anchor.x * 100}% ${anchor.y * 100}%`,
  }
}

/** Die Anziehpuppe: Basisbild und deckungsgleiche Ebenen, reine Bildüberlagerung. */
export function OutfitFigure({ baseImage, layers, label, focusGarmentId }: Props) {
  const focus = layers.findIndex((l) => l.garment.id === focusGarmentId)
  return (
    <div className={styles.figure} role="img" aria-label={label}>
      <Picture image={baseImage} />
      {layers.map((layer, index) => (
        <Picture
          key={layer.garment.id}
          data-layer={layer.garment.id}
          data-variant={layer.variant.id}
          className={focus !== -1 && index > focus ? styles.faded : undefined}
          image={layer.variant.image}
          style={transformOf(layer)}
        />
      ))}
    </div>
  )
}
