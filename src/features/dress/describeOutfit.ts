import type { ResolvedLayer } from '../../domain/outfit'

/** Textfassung der Figur für Vorlesehilfen und Outfit-Karten. */
export const describeOutfit = (layers: ResolvedLayer[]) =>
  layers.length === 0 ? 'Figur ohne Kleidung' : layers.map((l) => l.garment.name).join(', ')
