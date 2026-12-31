/**
 * « Mon parcours ». Filmed on a local web app in development, with the journal of its faithful
 * reader (`fakeJourney.ts`) and `film.patch` applied.
 *   node shots/reading-map.mjs <fr|en> <out>
 */
import { shoot } from '../shoot.mjs'

const [lang, out] = process.argv.slice(2)
const FR = lang === 'fr'
export const init = `window.__FILM__ = {}
localStorage.setItem('bible-strong:journeyPrototype', JSON.stringify({ enabled: true, scenario: 'faithful',
  day: '', readToday: [], celebrations: {}, cases: { badges: 'many', cards: 'many' } }))`

if (process.argv[1].endsWith('reading-map.mjs'))
  await shoot({
    base: 'http://localhost:9191',
    out,
    lang,
    init,
    shots: async ({ page, go, take, tap }) => {
      await go('/journey/bible', 9000)
      await take('reading-map-a', 120, { scrolls: [[24, 90, 260]] })
      const tab = name => page.getByText(name, { exact: true }).last()
      await take('reading-map-b', 120, { at: { 18: () => tap(tab(FR ? 'Série' : 'Streak')) } })
      await take('reading-map-c', 120, { at: { 14: () => tap(tab('Badges')) } })
    },
  })
