// Little helpers shared by the scenes: Strobi's spins and his speed lines.
window.StrobiFx = (function () {
  // Turn `el` by `deg` around Strobi's body centre, as rig.at(t) returns it (fractions of his box).
  const spin = (el, center, deg) => {
    gsap.set(el, { rotation: deg, transformOrigin: `${(center[0] * 100).toFixed(2)}% ${(center[1] * 100).toFixed(2)}%` })
  }
  // A speed line that draws in from its start and lets go from its start too, like a dash offset.
  // phase runs 0 -> 1 over one stroke; returns nothing, writes the path.
  const streak = (path, x1, y1, x2, y2, phase) => {
    const head = Math.min(1, phase * 1.7), tail = Math.max(0, phase * 1.7 - 0.7)
    path.setAttribute("d", `M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}`)
    path.setAttribute("pathLength", "1")
    path.setAttribute("stroke-dasharray", `${Math.max(0.0001, head - tail).toFixed(4)} 2`)
    path.setAttribute("stroke-dashoffset", (-tail).toFixed(4))
    path.style.visibility = head - tail < 0.02 ? "hidden" : "visible"
  }
  return { spin, streak }
})()
