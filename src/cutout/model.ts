import type { ImageSegmenter } from '@mediapipe/tasks-vision'
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'
import modelPath from '../assets/modelle/selfie_multiclass_256x256.tflite?url'
import type { Segmentation } from './parts'

// Reihenfolge der Klassen im Modell selfie_multiclass_256x256
const CLASS = { background: 0, face: 3, clothes: 4, others: 5 }

let segmenter: Promise<ImageSegmenter> | undefined

/** Lädt Programm und Modell beim ersten Bedarf (rund 20 MB, danach aus dem Browser-Speicher). */
function load(): Promise<ImageSegmenter> {
  segmenter ??= import('@mediapipe/tasks-vision')
    .then(({ ImageSegmenter }) =>
      ImageSegmenter.createFromOptions(
        { wasmLoaderPath, wasmBinaryPath },
        {
          baseOptions: { modelAssetPath: modelPath, delegate: 'CPU' },
          runningMode: 'IMAGE',
          outputCategoryMask: false,
          outputConfidenceMasks: true,
        },
      ),
    )
    .catch((error: unknown) => {
      segmenter = undefined // nächster Versuch lädt neu
      throw error
    })
  return segmenter
}

/** Erkennt Person, Kleidung und Schuhe. Rechnet vollständig im Browser. */
export async function segment(picture: HTMLCanvasElement): Promise<Segmentation> {
  const model = await load()
  const { width, height } = picture
  const photo = picture.getContext('2d')!.getImageData(0, 0, width, height).data
  const result = model.segment(picture)
  const masks = result.confidenceMasks!
  const read = (index: number) => masks[index]!.getAsFloat32Array().slice()
  const segmentation = {
    width,
    height,
    photo,
    background: read(CLASS.background),
    face: read(CLASS.face),
    clothes: read(CLASS.clothes),
    others: read(CLASS.others),
  }
  result.close()
  return segmentation
}
