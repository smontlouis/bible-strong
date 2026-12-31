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
    localStorage.setItem('bible-strong:journeyPrototype', JSON.stringify(prototype))
  },
  [{ conversations }, journey]
)
const page = await context.newPage()
page.setDefaultTimeout(15000)
await page.clock.install({ time: NOW })
for (const [id, [path, act]] of Object.entries(CARDS)) {
  if (only.length && !only.includes(id)) continue
  await page.goto(base + path, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(7000)
  if (act) {
    await act(page)
    await page.waitForTimeout(1500)
  }
  if (id !== 'strobi-history') await page.addStyleTag({ content: '.bs-assistant-avatar{display:none!important}' })
  await page.screenshot({ path: `${out}/${id}.png` })
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `${out}/${id}.png`, '-c:v', 'libwebp', '-quality', '82', `${out}/${id}.webp`])
  fs.rmSync(`${out}/${id}.png`)
  console.log(lang, id)
}
await browser.close()
