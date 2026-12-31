import { createContext, use, useEffect, useReducer, type ImgHTMLAttributes } from 'react'
import type { Pictures } from '../data/pictures'
import type { ImageRef } from '../domain/types'

export const PicturesContext = createContext<Pictures | null>(null)

export function usePictures(): Pictures {
  const pictures = use(PicturesContext)
  if (!pictures) throw new Error('Bilder brauchen einen WardrobeProvider')
  return pictures
}

/** Adresse eines Bildes, undefined solange es lädt. */
export function useImageUrl(image: ImageRef | null): string | undefined {
  const pictures = usePictures()
  const [attempt, again] = useReducer((n: number) => n + 1, 0)
  const url = image ? pictures.peek(image) : undefined

  useEffect(() => {
    if (!image || url) return
    let active = true
    const update = () => active && again()
    pictures.load(image).then(update, () => window.addEventListener('online', update, { once: true }))
    return () => {
      active = false
      window.removeEventListener('online', update)
    }
  }, [image, url, attempt, pictures])

  return url
}

interface Props extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  image: ImageRef | null
}

/** Zeigt ein Bild aus dem privaten Speicher. */
export function Picture({ image, alt = '', ...rest }: Props) {
  return <img src={useImageUrl(image)} alt={alt} draggable={false} {...rest} />
}
