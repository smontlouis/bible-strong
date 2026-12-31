/**
 * Films the app frame by frame for the guide's films: 30 frames a second on a stopped clock, so
 * that nothing ever stutters and nothing is seen loading. Each shot gives an `.mp4` and the list of
 * its touches (`.json`), which the montage draws as a finger.
 *
 *   import { shoot } from './shoot.mjs'
 *   await shoot({ out, lang: 'fr', shots: async ({ page, go, take, until, tap, scrollTo }) => { … } })
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'

const { chromium } = createRequire(`${process.cwd()}/`)('playwright')
const ease = u => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2)
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

/** Hides Strobi's bubble: the films have their own. */
const hideBubble = () => {
  for (const element of document.querySelectorAll('[aria-label*="Strobi"]')) {
    const box = element.getBoundingClientRect()
    if (box.width > 90 || box.height > 90 || getComputedStyle(element).position === 'static') {
      const holder = element.closest('[style*="position: absolute"],[style*="position: fixed"]')
      const held = holder?.getBoundingClientRect()
      if (held && held.width < 90 && held.height < 90) holder.style.visibility = 'hidden'
      continue
    }
    element.style.visibility = 'hidden'
  }
}

export async function shoot({
  base = 'https://web.bible-strong.app',
  out,
  lang = 'fr',
  width = 402,
  height = 740,
  scale = 2.4,
  time = '2026-12-28T10:00:00',
  init,
  route,
  shots,
}) {
  fs.mkdirSync(out, { recursive: true })
  const touch = width < 700
  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    hasTouch: touch,
    isMobile: touch,
    locale: lang === 'fr' ? 'fr-FR' : 'en-US',
    colorScheme: 'light',
  })
  await context.addInitScript(() =>
    localStorage.setItem('bible-strong:isOnboardingCompleted', 'true')
  )
  if (init) await context.addInitScript(init)
  if (route) await route(context)
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  await page.clock.install({ time: new Date(time) })

  let events = []
  let frame = 0
  let running = false

  /** Loads a page and lets it settle in real time, before the clock stops. */
  const go = async (path, settle = 7000) => {
    if (running) await page.clock.resume()
    running = false
    await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 200000 })
    await wait(settle)
  }
  const tick = () => page.clock.runFor(frame % 3 ? 33 : 34)
  /** Off camera: lets time pass until something shows, for what comes from the network. */
  const until = async (locator, timeout = 15000) => {
    const end = Date.now() + timeout
    while (Date.now() < end) {
      if (await locator.isVisible().catch(() => false)) return
      await page.clock.runFor(33)
      await wait(30)
    }
    throw new Error(`Never shown: ${locator}`)
  }
  /** Touches the middle of something, or a point of it (`[0..1, 0..1]`). */
  const tap = async (locator, [u, v] = [0.5, 0.5]) => {
    const box = await locator.boundingBox()
    const x = box.x + box.width * u
    const y = box.y + box.height * v
    events.push(['tap', frame, Math.round(x), Math.round(y)])
    if (touch) await page.touchscreen.tap(x, y)
    else await page.mouse.click(x, y)
  }
  /** The vertical scroller that fills the page, or the horizontal one with `axis: 'x'`. */
  const scroller = axis =>
    page.evaluate(axis => {
      let found = null
      for (const element of document.querySelectorAll('div')) {
        const box = element.getBoundingClientRect()
        const style = getComputedStyle(element)
        const scrolls =
          axis === 'x'
            ? /auto|scroll/.test(style.overflowX) && element.scrollWidth > element.clientWidth + 20
            : /auto|scroll/.test(style.overflowY) &&
              element.scrollHeight > element.clientHeight + 20
        if (scrolls && box.width > 300 && box.height > 200 && box.left < innerWidth && box.left > -20)
          found = element
      }
      window.__scroller = found
      return found ? (axis === 'x' ? found.scrollLeft : found.scrollTop) : null
    }, axis)

  /**
   * One shot. `at` says what happens at a frame (`{ 30: () => tap(…) }`); `scrolls` moves the page
   * between two frames: `[from, to, distance]`, the distance in points or a function giving it.
   */
  const take = async (name, frames, { at = {}, scrolls = [], axis = 'y' } = {}) => {
    const folder = `${out}/${name}`
    fs.rmSync(folder, { recursive: true, force: true })
    fs.mkdirSync(folder, { recursive: true })
    events = []
    if (!running) {
      await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1200))
      running = true
    }
    const moves = scrolls.map(([from, to, by]) => ({ from, to, by }))
    for (frame = 0; frame < frames; frame++) {
      if (at[frame]) await at[frame]()
      for (const move of moves) {
        if (frame === move.from) {
          move.start = (await scroller(axis)) ?? 0
          move.distance = typeof move.by === 'function' ? await move.by() : move.by
        }
        if (frame < move.from || frame > move.to) continue
        const u = ease((frame - move.from) / (move.to - move.from))
        await page.evaluate(
          ([axis, value]) => {
            if (window.__scroller) window.__scroller[axis === 'x' ? 'scrollLeft' : 'scrollTop'] = value
          },
          [axis, move.start + move.distance * u]
        )
      }
      await tick()
      await page.evaluate(hideBubble)
      await page.screenshot({
        path: `${folder}/${String(frame).padStart(4, '0')}.jpg`,
        type: 'jpeg',
        quality: 92,
      })
    }
    fs.writeFileSync(`${out}/${name}.json`, JSON.stringify({ frames, width, height, events }))
    // Even sizes, and a key frame every half second: the montage seeks in the shot.
    execFileSync('ffmpeg', [
      ...['-y', '-v', 'error', '-framerate', '30', '-i', `${folder}/%04d.jpg`],
      ...['-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2:out_color_matrix=bt709,format=yuv420p'],
      ...['-c:v', 'libx264', '-crf', '15', '-preset', 'slow', '-g', '15', `${out}/${name}.mp4`],
    ])
    console.log(lang, name, frames, JSON.stringify(events))
  }
  /** The distance that brings something `y` points under the top of the page. */
  const scrollTo = (locator, y) => async () => (await locator.boundingBox()).y - y

  try {
    await shots({ page, context, go, take, until, tap, scrollTo, scroller, wait })
  } finally {
    await browser.close()
  }
}
