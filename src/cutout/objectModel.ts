import type { InteractiveSegmenter } from '@mediapipe/tasks-vision'
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'
import modelPath from '../assets/modelle/interactive_segmentation.task?url'

/** BrushMode.POSITIVE. Die Bibliothek beschreibt den Wert nur als Typ und liefert ihn nicht mit. */
const POSITIVE = 1

let segmenter: Promise<InteractiveSegmenter> | undefined

/** Lädt Programm und Modell beim ersten Bedarf (rund 35 MB, danach aus dem Browser-Speicher). */
function load(): Promise<InteractiveSegmenter> {
  segmenter ??= import('@mediapipe/tasks-vision')
    .then(({ InteractiveSegmenter }) =>
      InteractiveSegmenter.createFromOptions(
        { wasmLoaderPath, wasmBinaryPath },
        { baseOptions: { modelAssetPath: modelPath, delegate: 'CPU' } },
      ),
    )
    .catch((error: unknown) => {
      segmenter = undefined // nächster Versuch lädt neu
      throw error
    })
  return segmenter
}

export interface ObjectMask {
  width: number
  height: number
  /** Zugehörigkeit zum angetippten Gegenstand, 0 bis 1 */
  values: Float32Array
}

/** Findet den Gegenstand an den angegebenen Stellen (Anteile des Bildes). Rechnet vollständig im Browser. */
export async function segmentObject(picture: HTMLCanvasElement, points: { x: number; y: number }[]): Promise<ObjectMask> {
  const model = await load()
  model.setImage(picture)
  const mask = model.segment(points.map((point) => ({ brushMode: POSITIVE, isCompleted: true, point: [point] })))
  const result = { width: mask.width, height: mask.height, values: mask.getAsFloat32Array().slice() }
  mask.close()
  return result
}
