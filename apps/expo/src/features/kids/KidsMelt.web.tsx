import type { KidsMeltProps } from './KidsMelt'

/** A piece of the painting that melts, near the left and right edges or at its foot, into what lies behind it. */
const KidsMelt = ({ melt, painting, left = 0, width, height, foot, children }: KidsMeltProps) => {
  const mask = foot
    ? `linear-gradient(#000 calc(100% - ${melt}px), transparent)`
    : `linear-gradient(to right, transparent, #000 ${melt}px, #000 calc(100% - ${melt}px), transparent) ${-left}px 0 / ${painting}px 100% no-repeat`
  return (
    <div style={{ position: 'relative', width, height, mask, WebkitMask: mask }}>{children}</div>
  )
}

export default KidsMelt
