/**
 * Renders a film of the guide, its music and its poster.
 *   node render.mjs <project> <id> <fr|en> [stills t1 t2 …]
 * `<project>` holds `assets/` (PulpDisplay-ExtraBold.otf, PulpDisplay-SemiBold.otf, gsap.min.js,
 * strobi-rig.js built by ../strobi-rig), `plans/<lang>/` (what shoot.mjs wrote) and gets `out/`.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(`${process.cwd()}/`)('playwright')
const here = path.dirname(fileURLToPath(import.meta.url))
const [project, id, lang, mode, ...times] = process.argv.slice(2)
const DURATION = 18
const FPS = 30
const WORKERS = Number(process.env.WORKERS ?? 2)
const run = args => execFileSync('ffmpeg', ['-y', '-v', 'error', ...args])

for (const file of ['index.html', 'film.js', 'films.js'])
  fs.copyFileSync(path.join(here, file), path.join(project, file))
const shots = ['a', 'b', 'c'].map(letter => {
  const plan = `${project}/plans/${lang}/${id}-${letter}`
  const frames = `${project}/shots/${lang}/${id}-${letter}`
  fs.rmSync(frames, { recursive: true, force: true })
  fs.mkdirSync(frames, { recursive: true })
  run(['-i', `${plan}.mp4`, '-qscale:v', '2', `${frames}/%04d.jpg`])
  return JSON.parse(fs.readFileSync(`${plan}.json`, 'utf8'))
})

const draw = async (moments, nameOf) => {
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] })
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } })
  page.on('pageerror', error => console.log('ERROR', error.message))
  await page.addInitScript(value => (window.SHOTS = value), shots)
  await page.goto(`file://${path.resolve(project)}/index.html?film=${id}&lang=${lang}`)
  await page.evaluate(() => window.ready)
  for (const moment of moments) {
    await page.evaluate(time => window.seek(time), moment)
    await page.screenshot({ path: nameOf(moment), type: 'jpeg', quality: 94 })
  }
  await browser.close()
}

const out = `${project}/out/${lang}`
fs.mkdirSync(out, { recursive: true })
if (mode === 'stills') {
  await draw(times.map(Number), time => `${out}/${id}-${time.toFixed(2)}.jpg`)
} else {
  const frames = `${project}/frames/${lang}-${id}`
  fs.rmSync(frames, { recursive: true, force: true })
  fs.mkdirSync(frames, { recursive: true })
  const total = DURATION * FPS
  await Promise.all(
    Array.from({ length: WORKERS }, (_, worker) => {
      const from = Math.floor((worker * total) / WORKERS)
      const to = Math.floor(((worker + 1) * total) / WORKERS)
      return draw(
        Array.from({ length: to - from }, (_, index) => (from + index) / FPS),
        time => `${frames}/${String(Math.round(time * FPS)).padStart(4, '0')}.jpg`
      )
    })
  )
  // The piece's opening, then its last bars from the second beat before the final chord: both
  // cuts fall on a bar (14 s and 26 s), so the chord lands with the logo.
  const { music } = JSON.parse(
    execFileSync('node', ['-e', `global.window={};require('./films.js');console.log(JSON.stringify(window.FILMS['${id}']))`], { cwd: project })
  )
  const piece = music === 'kids' ? 'bible-strong-kids' : 'plan-by-passage'
  run([
    ...['-framerate', String(FPS), '-i', `${frames}/%04d.jpg`],
    ...['-i', path.join(here, `../orchestra/${piece}.m4a`)],
    '-filter_complex',
    `[1:a]asplit[x][y];[x]atrim=0:14.02,asetpts=PTS-STARTPTS[s];[y]atrim=25.98:30,asetpts=PTS-STARTPTS[e];` +
      `[s][e]acrossfade=d=0.04:c1=tri:c2=tri,volume=-3dB,afade=t=out:st=16.6:d=1.4[a];` +
      `[0:v]scale=720:1280:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p[v]`,
    ...['-map', '[v]', '-map', '[a]', '-t', String(DURATION)],
    ...['-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'],
    ...['-ar', '48000', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', `${out}/${id}.mp4`],
  ])
  // The poster is the question, its words all in place.
  run(['-i', `${frames}/${String(Math.round(2.1 * FPS)).padStart(4, '0')}.jpg`, '-vf', 'scale=540:960', '-c:v', 'libwebp', '-quality', '84', `${out}/${id}.webp`])
  fs.rmSync(frames, { recursive: true, force: true })
  console.log(lang, id, Math.round(fs.statSync(`${out}/${id}.mp4`).size / 1024), 'KB')
}
