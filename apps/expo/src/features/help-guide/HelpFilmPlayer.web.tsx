import type { HelpFilmPlayerProps } from './HelpFilmPlayer'

const HelpFilmPlayer = ({ url, poster, title, onError }: HelpFilmPlayerProps) => (
  <video
    src={url}
    poster={poster}
    aria-label={title}
    controls
    autoPlay
    playsInline
    onError={onError}
    style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }}
  />
)

export default HelpFilmPlayer
