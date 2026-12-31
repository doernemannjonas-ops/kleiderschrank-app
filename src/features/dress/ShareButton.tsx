import { useAction } from '../../app/notices'
import { useWardrobe } from '../../app/WardrobeProvider'
import { Button } from '../../components/Button'
import { usePictures } from '../../components/Picture'
import { shareFile } from '../../components/share'
import { resolveLayers } from '../../domain/outfit'
import type { Layer } from '../../domain/types'
import { drawOutfit } from './outfitPicture'

/** Outfit als Bild teilen oder speichern. */
export function ShareButton({ name, layers }: { name: string; layers: Layer[] }) {
  const { base, catalog } = useWardrobe()
  const pictures = usePictures()
  const { busy, run } = useAction()
  const share = () => run(async () => shareFile(await drawOutfit(pictures, base.image, resolveLayers(layers, catalog)), `${name.trim() || 'Outfit'}.jpg`))
  return <Button disabled={busy} onClick={() => void share()}>Als Bild teilen</Button>
}
