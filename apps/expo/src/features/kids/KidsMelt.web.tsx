import type { KidsMeltProps } from './KidsMelt'

/** A picture whose left and right edges melt into what lies behind it. */
const KidsMelt = ({ size, width, height, style, children }: KidsMeltProps) => {
  const maskImage = `linear-gradient(to right, transparent, #000 ${size}px, #000 calc(100% - ${size}px), transparent)`
  return (
    <div style={{ ...style, width, height, maskImage, WebkitMaskImage: maskImage }}>{children}</div>
  )
}

export default KidsMelt
