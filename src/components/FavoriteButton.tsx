import { IconButton } from './IconButton'

interface Props {
  name: string
  isFavorite: boolean
  onToggle: () => void
}

export const FavoriteButton = ({ name, isFavorite, onToggle }: Props) => (
  <IconButton icon="heart" isFilled={isFavorite} label={`${name} als Favorit`} aria-pressed={isFavorite} onClick={onToggle} />
)
