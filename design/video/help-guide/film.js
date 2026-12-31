/**
 * The montage shared by the films of the guide: 18 s at 30 frames a second, cut on 120 BPM (a beat
 * is half a second, a bar two seconds). 0 s the question, 3, 7 and 11 s the three shots, 15 s the
 * end. `seek(t)` draws the film at a time, always the same way.
 */
const $ = id => document.getElementById(id)
const clamp = (value, low, high) => Math.max(low, Math.min(high, value))
const query = new URLSearchParams(location.search)
const ID = query.get('film')
const LANG = query.get('lang') ?? 'fr'
const FILM = window.FILMS[ID]
const WORDS = FILM[LANG]
const CUTS = [3, 7, 11]
const END = 15
const PHONE = FILM.device === 'phone'
const tl = gsap.timeline({ paused: true })
document.documentElement.lang = LANG
$('where').firstChild.innerHTML = WORDS.where.join('<i>›</i>')

// The device, and what one point of the app measures in the film.
const BOX = PHONE ? { left: 160, top: 496, width: 760, height: 1399 } : { left: 50, top: 520, width: 980, height: 740 }
const device = $('device')
device.classList.add(FILM.device)
for (const [side, value] of Object.entries(BOX)) device.style[side] = `${value}px`

// Titles: [start, end, middle, largest size].
const TIMES = [[0.1, 2.75, 300, 128], [3.15, 6.85, 268, 124], [7.1, 10.85, 268, 124], [11.1, 14.6, 268, 124]]
const boxes = TIMES.map(([start, end, middle, size], index) => {
  const box = document.createElement('div')
  box.className = 't'
  let words = 0
  for (const text of WORDS.titles[index]) {
    const line = document.createElement('span')
    line.className = 'l'
    text.split('*').forEach((part, position) => {
      if (!part) return
      const marked = position % 2 === 1
      const holder = marked ? document.createElement('span') : line
      if (marked) {
        holder.className = 'm'
        const mark = document.createElement('u')
        holder.append(mark)
        line.append(holder)
        tl.fromTo(mark, { scaleX: 0 }, { scaleX: 1, duration: 0.42, ease: 'power3.inOut' }, start + 0.38)
      }
      for (const word of part.split(/( )/)) {
        if (word === ' ' || !word) {
          holder.append(document.createTextNode(word ? '\u00a0' : ''))
          continue
        }
        const clip = document.createElement('span')
        clip.className = 'w'
        const inner = document.createElement('i')
        inner.textContent = word
        clip.append(inner)
        holder.append(clip)
        tl.fromTo(inner, { yPercent: 125, rotation: 5 }, { yPercent: 0, rotation: 0, duration: 0.5, ease: 'power4.out' }, start + words++ * 0.07)
      }
    })
    box.append(line)
  }
  $('titles').append(box)
  tl.set(box, { opacity: 0 }, 0)
    .set(box, { opacity: 1, y: 0 }, start)
    .fromTo(box, { opacity: 1, y: 0 }, { opacity: 0, y: -36, duration: 0.22, ease: 'power2.in', immediateRender: false }, end - 0.22)
  return [box, middle, size]
})
const fitTitles = () =>
  boxes.forEach(([box, middle, size]) => {
    box.style.fontSize = '100px'
    const widest = Math.max(
      ...[...box.children].map(line => {
        const range = document.createRange()
        range.selectNodeContents(line)
        return range.getBoundingClientRect().width
      })
    )
    box.style.fontSize = `${Math.min(size, 95000 / widest)}px`
    box.style.top = `${middle - box.offsetHeight / 2}px`
  })

// Background: one pale colour per part.
const [opening, ...colors] = FILM.bg
tl.set($('bg'), { backgroundColor: opening }, 0)
colors.forEach((color, index) => tl.to($('bg'), { backgroundColor: color, duration: 0.4 }, CUTS[index] - 0.1))
tl.to($('bg'), { backgroundColor: opening, duration: 0.4 }, END - 0.4)

// The device comes up, nods on each cut, and leaves before the end.
tl.fromTo(device, { y: 1500 }, { y: 0, duration: 0.6, ease: 'back.out(1.1)' }, CUTS[0] - 0.15)
CUTS.slice(1).forEach(cut =>
  tl.to(device, { scale: 0.97, duration: 0.12, ease: 'power2.out' }, cut - 0.1).to(device, { scale: 1, duration: 0.45, ease: 'back.out(2)' }, cut + 0.02)
)
tl.to(device, { y: 1500, rotation: 7, duration: 0.45, ease: 'power2.in' }, END - 0.45)

// Keys, under a computer.
FILM.shots.forEach(({ keys }, index) => {
  if (!keys) return
  const row = document.createElement('div')
  row.className = 'keys'
  row.innerHTML = keys.map(key => `<div class="key">${key}</div>`).join('')
  $('keycaps').append(row)
  const start = CUTS[index] + 0.1
  const end = index < 2 ? CUTS[index + 1] - 0.3 : END - 0.5
  tl.set(row, { opacity: 0 }, 0).set(row, { opacity: 1 }, start)
  tl.fromTo(row.children, { y: 760 }, { y: 0, duration: 0.5, ease: 'back.out(1.5)', stagger: 0.07 }, start)
  tl.to(row.children, { y: 760, duration: 0.3, ease: 'power2.in' }, end)
  row.pressed = false
})

// The end: the logo's disc lands, and Strobi becomes its centre.
tl.fromTo($('mark'), { scale: 0, rotation: -40 }, { scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(1.6)' }, END - 0.75)
  .to($('mark'), { scale: 1.06, duration: 0.08 }, END)
  .to($('mark'), { scale: 1, duration: 0.5, ease: 'elastic.out(1.2,.45)' }, END + 0.08)
tl.fromTo('#brand i', { yPercent: 125 }, { yPercent: 0, duration: 0.55, ease: 'power4.out' }, END + 0.3)
tl.fromTo('#where', { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }, END + 0.9)

// Strobi asks with the title, looks at each shot from a side, then lands in the logo.
const strobi = $('strobi')
const at = { x: 540, y: 1060, s: 1.6, sx: 1, sy: 1 }
const go = (time, duration, to, ease = 'power2.out') => tl.to(at, { ...to, duration, ease }, time)
go(2.3, 0.14, { sx: 1.08, sy: 0.9 })
go(2.44, 0.2, { y: 990, sx: 0.94, sy: 1.08 })
go(2.64, 0.36, { y: 2300 }, 'power2.in')
const SIDES = PHONE ? [[-200, 128, 1735], [1290, 952, 1740], [-200, 128, 1700]] : [[-200, 150, 1690], [1290, 930, 1690], [-200, 150, 1690]]
SIDES.forEach(([outside, inside, y], index) => {
  const start = CUTS[index] + 0.5
  const end = (CUTS[index + 1] ?? END - 0.6) - 0.45
  tl.set(at, { x: outside, y, s: 0.84, sx: 1, sy: 1 }, start - 0.1)
  go(start, 0.55, { x: inside }, 'back.out(1.5)')
  go(end, 0.35, { x: outside }, 'power2.in')
})
tl.set(at, { x: 540, y: -220, s: 0.922 }, END - 0.55)
go(END - 0.45, 0.45, { y: 920, sx: 0.93, sy: 1.1 }, 'power2.in')
go(END, 0.08, { sx: 1.12, sy: 0.88 }, 'power1.out')
go(END + 0.08, 0.5, { sx: 1, sy: 1 }, 'elastic.out(1.2,.45)')
const towards = side => [side * 0.6, 0.4]
const rig = StrobiRig.create($('squash'), {
  track: [
    [0, { state: 'idle', face: 'neutral', lookAt: [0, 0.8] }],
    [0.7, { face: 'confused', lookAt: [0.3, 0.8] }],
    [1.7, { face: 'surprised', lookAt: [0, 0.6] }],
    ...CUTS.flatMap((cut, index) => {
      const side = index === 1 ? -1 : 1
      return [
        [cut + 0.4, { face: 'inspecting', lookAt: towards(side) }],
        [cut + 1.6, { face: 'surprised', lookAt: [side * 0.5, 0.6] }],
        [cut + 2.6, { face: 'happy', lookAt: towards(side), poke: 'nod' }],
      ]
    }),
    [END - 0.5, { face: 'surprised', lookAt: [0, -0.4] }],
    [END, { face: 'happy', lookAt: [0, 0.05] }],
    [END + 1, { poke: 'nod' }],
    [END + 2, { lookAt: [0, 0] }],
  ],
})

// The shots: frames in `shots/<lang>/<id>-<a|b|c>/`, touches in the `.json` beside them.
const NAMES = ['a', 'b', 'c'].map(letter => `shots/${LANG}/${ID}-${letter}`)
let shots = []
const setImage = async (element, source) => {
  if (element.dataset.source === source) return
  element.dataset.source = source
  element.src = source
  await element.decode().catch(() => {})
}
// A shot starts just after its cut; one longer than its part is played faster, to be seen to its end.
const ROOM = [110, 110, 100]
const speedOf = index => Math.max(1, shots[index].frames / ROOM[index])
const momentOf = (index, time) => ((time - CUTS[index]) * 30 - 6) * speedOf(index)
const frameOf = (index, time) => clamp(Math.floor(momentOf(index, time)), 0, shots[index].frames - 1)
const sourceOf = (index, time) => `${NAMES[index]}/${String(frameOf(index, time) + 1).padStart(4, '0')}.jpg`

/** Brings a shot closer to its point, without ever showing its edge. */
const frameShot = (image, index) => {
  const { zoom = 1, x = 0, y = 0 } = FILM.shots[index]
  const { width, height } = shots[index]
  const scale = (BOX.width / width) * zoom
  image.style.width = `${width * scale}px`
  image.style.height = zoom === 1 ? '100%' : `${height * scale}px`
  image.style.left = `${clamp(BOX.width / 2 - x * scale, BOX.width - width * scale, 0)}px`
  image.style.top = zoom === 1 ? 0 : `${clamp(BOX.height / 2 - y * scale, BOX.height - height * scale, 0)}px`
}

async function drawShots(time) {
  let index = 0
  CUTS.forEach((cut, position) => {
    if (time >= cut) index = position
  })
  const jobs = [setImage($('shot'), sourceOf(index, time))]
  // One shot pushes the other out, over the cut.
  const slide = index && time < CUTS[index] + 0.4 ? gsap.parseEase('power3.inOut')((time - CUTS[index]) / 0.4) : 1
  $('shot2').style.display = slide < 1 ? 'block' : 'none'
  $('shot').style.transform = `translateX(${(1 - slide) * BOX.width}px)`
  if (slide < 1) {
    jobs.push(setImage($('shot2'), sourceOf(index - 1, time)))
    $('shot2').style.transform = `translateX(${-slide * BOX.width}px)`
  }
  await Promise.all(jobs)

  frameShot($('shot'), index)
  if (slide < 1) frameShot($('shot2'), index - 1)

  const shot = shots[index]
  const scale = BOX.width / shot.width
  const frame = momentOf(index, time)
  let touch = null
  let pressed = 0
  for (const [kind, when, x, y] of shot.events) {
    const since = frame - when
    if (kind === 'tap' && since > -7 && since < 9) touch = { since, x, y }
    if (kind === 'key' && since > -3 && since < 8) pressed = since < 0 ? (since + 3) / 3 : 1 - since / 8
  }
  const finger = $('tap')
  finger.style.opacity = touch && PHONE ? (touch.since < 0 ? (touch.since + 7) / 7 : 1 - touch.since / 9) : 0
  if (touch) {
    finger.style.left = `${touch.x * scale}px`
    finger.style.top = `${touch.y * scale}px`
    finger.style.transform = `scale(${touch.since < 0 ? 1.35 - (0.5 * (touch.since + 7)) / 7 : 0.85 + (0.5 * touch.since) / 9})`
  }
  document.querySelectorAll('.key').forEach(key => {
    key.style.translate = `0 ${pressed * 12}px`
    key.style.boxShadow = `0 ${14 - pressed * 12}px 0 #cfdaf5,0 34px 60px rgba(16,27,53,.16)`
  })
}

window.seek = async time => {
  const t = Math.max(time, 0.001)
  tl.time(t, true)
  tl.time(t)
  rig.at(t)
  strobi.style.transform = `translate(${at.x - 150}px,${at.y - 150}px) scale(${at.s * at.sx},${at.s * at.sy})`
  await drawShots(t)
}
window.ready = (async () => {
  shots = window.SHOTS
  for (const family of ['P8', 'P6']) await document.fonts.load(`100px ${family}`)
  await document.fonts.ready
  fitTitles()
  await window.seek(0)
})()
