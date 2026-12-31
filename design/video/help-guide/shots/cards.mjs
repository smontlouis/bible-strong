/**
 * The pictures of the cards an account shows: Strobi and « Mon parcours ». Taken on a local web
 * app with `film.patch` applied, with an example reader. Other cards are taken on the public app.
 *   node shots/cards.mjs <fr|en> <out> [card …]
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { STYLE } from './strobi-ask.mjs'

const { chromium } = createRequire(`${process.cwd()}/`)('playwright')
const [lang, out, ...only] = process.argv.slice(2)
const FR = lang === 'fr'
const base = 'http://localhost:9191'
const NOW = new Date('2026-12-28T10:00:00').getTime()
const HOUR = 3600000
const TITLES = FR
  ? ['Que veut dire « naître de nouveau » ?', 'Lectio Divina', 'Pourquoi Jonas fuit-il à Tarsis ?', 'Préparer une étude sur Ruth', 'Le mot hébreu « hesed »', 'Comment prier avec les psaumes ?', 'Paul et la loi dans Galates', 'Les fêtes d’Israël', 'Qui était Melchisédek ?']
  : ['What does “born again” mean?', 'Lectio Divina', 'Why does Jonah flee to Tarshish?', 'Preparing a study on Ruth', 'The Hebrew word “hesed”', 'How can I pray with the Psalms?', 'Paul and the law in Galatians', 'The feasts of Israel', 'Who was Melchizedek?']
const AGO = [1, 3, 26, 50, 75, 122, 170, 240, 330]
const COUNTS = [3, 5, 2, 6, 1, 4, 2, 3, 2]
const conversations = TITLES.map((title, index) => ({ id: `film-${index}`, title, updatedAt: NOW - AGO[index] * HOUR, messages: Array.from({ length: 2 * COUNTS[index] }, (_, one) => ({ id: `${index}-${one}`, role: one % 2 ? 'assistant' : 'user', text: title, state: 'complete', createdAt: NOW - AGO[index] * HOUR })) }))
const journey = { enabled: true, scenario: 'faithful', day: '', readToday: [], celebrations: {}, cases: { badges: 'many', cards: 'many' } }

const JOHN = FR ? '/bible/lsg/john/3' : '/bible/kjv/john/3'
const CARDS = {
  streak: ['/journey/streak'],
  badges: ['/journey/steps'],
  elsewhere: [
    '/journey/elsewhere',
    // Genesis opened, and its first chapters touched one after the other.
    async page => {
      await page.touchscreen.tap(120, 117)
      await page.waitForTimeout(900)
      for (let chapter = 1; chapter <= 7; chapter++) {
        await page.getByText(String(chapter), { exact: true }).first().tap()
        await page.waitForTimeout(150)
      }
    },
  ],
  // John 3, its answers recorded from the public app in `<HAR>/john-3-<lang>.har`.
  'strobi-intro': [JOHN],
  'strobi-explain': [
    JOHN,
    async page => {
      await page.getByText(FR ? /^Car Dieu a tant aimé/ : /^For God so loved/).first().tap()
      await page.waitForTimeout(2500)
      await page.getByText(FR ? 'Approfondir' : 'Go deeper', { exact: true }).first().tap()
      await page.waitForTimeout(6000)
    },
  ],
  'strobi-context': [
    JOHN,
    async page => {
      await page.evaluate(() => window.dispatchEvent(new Event('bible-strong:open-assistant')))
      await page.addStyleTag({ content: STYLE })
      await page.waitForTimeout(2500)
    },
  ],
  // On a computer: the reading mode fills the window from there.
  'reading-mode': [
    JOHN,
    async page => {
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.waitForTimeout(3000)
      await page.getByLabel(FR ? 'Options du passage' : 'Passage options').first().click()
      await page.waitForTimeout(800)
      await page.getByText(FR ? 'Mode lecture' : 'Reading mode', { exact: true }).last().click()
      await page.waitForTimeout(5000)
    },
  ],
  'strobi-history': [
    '/more?strobi=open',
    async page => {
      await page.addStyleTag({ content: STYLE })
      await page.locator(`[aria-label="${FR ? 'Vos conversations' : 'Your conversations'}"]`).first().click()
    },
  ],
}

fs.mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: FR ? 'fr-FR' : 'en-US' })
await context.addInitScript(
  ([film, prototype]) => {
    window.__FILM__ = film
    localStorage.setItem('bible-strong:isOnboardingCompleted', 'true')
    if (prototype) localStorage.setItem('bible-strong:journeyPrototype', JSON.stringify(prototype))
  },
  [{ conversations }, process.env.HAR ? null : journey]
)
if (process.env.HAR) {
  // Played back by hand: the recorded answers only allow the public app's own origin.
  const { log } = JSON.parse(fs.readFileSync(`${process.env.HAR}/john-3-${lang}.har`, 'utf8'))
  const answers = new Map()
  for (const { request, response } of log.entries)
    if (response.status === 200) answers.set(request.url, response.content)
  await context.route(/^https:\/\/(api|media)\.bible-strong\.app/, route => {
    const content = answers.get(route.request().url())
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
    if (!content) {
      if (process.env.DEBUG) console.log('missing', route.request().url())
      return route.fulfill({ status: 404, headers, json: {} })
    }
    return route.fulfill({
      headers,
      contentType: content.mimeType,
      body: Buffer.from(content.text ?? '', content.encoding === 'base64' ? 'base64' : 'utf8'),
    })
  })
}
const page = await context.newPage()
page.setDefaultTimeout(15000)
if (!process.env.HAR) await page.clock.install({ time: NOW })
// The first page starts the app; a link opened after it finds its tabs ready.
await page.goto(`${base}/more`, { waitUntil: 'domcontentloaded', timeout: 200000 })
await page.waitForTimeout(4000)
for (const [id, [path, act]] of Object.entries(CARDS)) {
  if (only.length && !only.includes(id)) continue
  await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 200000 })
  await page.waitForTimeout(7000)
  if (act) {
    await act(page)
    await page.waitForTimeout(1500)
  }
  if (!['strobi-history', 'strobi-context'].includes(id)) await page.addStyleTag({ content: '.bs-assistant-avatar{display:none!important}' })
  await page.screenshot({ path: `${out}/${id}.png` })
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `${out}/${id}.png`, '-c:v', 'libwebp', '-quality', '82', `${out}/${id}.webp`])
  fs.rmSync(`${out}/${id}.png`)
  console.log(lang, id)
}
await browser.close()
