/**
 * Strobi answers. Filmed on a local web app with `film.patch` applied (a reader signed in, a
 * prepared answer played through the real conversation, no account and no service).
 *   node shots/strobi-ask.mjs <fr|en> <out>
 */
import { shoot } from '../shoot.mjs'

const [lang, out] = process.argv.slice(2)
const FR = lang === 'fr'
const VERSION = FR ? 'LSG' : 'KJV'
const VERSES = FR
  ? {
      '43-3-3':
        'Jésus lui répondit : En vérité, en vérité, je te le dis, si un homme ne naît de nouveau, il ne peut voir le royaume de Dieu.',
      '26-36-26':
        'Je vous donnerai un cœur nouveau, et je mettrai en vous un esprit nouveau ; j’ôterai de votre corps le cœur de pierre, et je vous donnerai un cœur de chair.',
    }
  : {
      '43-3-3':
        'Jesus answered and said unto him, Verily, verily, I say unto thee, Except a man be born again, he cannot see the kingdom of God.',
      '26-36-26':
        'A new heart also will I give you, and a new spirit will I put within you: and I will take away the stony heart out of your flesh, and I will give you an heart of flesh.',
    }
const card = id => `https://bible-strong.app/assistant-widget/${id}`
const widget = (id, title, book, chapter, verse) => ({
  id,
  kind: 'passages',
  title,
  passages: [{ book, chapter, start: verse, end: verse, version: VERSION }],
})
export const QUESTION = FR ? 'Que veut dire « naître de nouveau » ?' : 'What does “born again” mean?'
const ANSWER = FR
  ? `Jésus répond à Nicodème, un homme instruit qui vient le voir de nuit. Il ne lui demande pas un effort de plus, mais **un commencement**.

[Jean 3:3](${card('w1')})

Le mot grec *anōthen* a deux sens : « de nouveau » et « d’en haut ». Cette naissance vient donc de Dieu.

[Ézéchiel 36:26](${card('w2')})

Nicodème, qui enseignait les prophètes, pouvait reconnaître cette promesse d’un cœur nouveau.`
  : `Jesus is answering Nicodemus, a learned man who comes to him by night. He does not ask for one more effort, but for **a beginning**.

[John 3:3](${card('w1')})

The Greek word *anōthen* has two senses: “again” and “from above”. This birth therefore comes from God.

[Ezekiel 36:26](${card('w2')})

Nicodemus, who taught the prophets, could recognise this promise of a new heart.`
const SCRIPT = [
  {
    answer: ANSWER,
    widgets: [
      widget('w1', FR ? 'Jean 3:3' : 'John 3:3', 43, 3, 3),
      widget('w2', FR ? 'Ézéchiel 36:26' : 'Ezekiel 36:26', 26, 36, 26),
    ],
    followUps: FR
      ? ['Qui était Nicodème ?', 'Que signifie « naître d’eau et d’Esprit » ?']
      : ['Who was Nicodemus?', 'What does “born of water and of the Spirit” mean?'],
  },
]
/** On a phone the conversation fills the screen, as in the app. */
export const STYLE = `
.bs-assistant-modal{width:100vw!important;height:100dvh!important;max-height:none!important;border-radius:0!important}
[data-radix-popper-content-wrapper]{transform:none!important;inset:0!important}
.bs-assistant-icon[aria-label*="diagnosti" i],.bs-assistant-icon[aria-label*="debug" i]{display:none!important}`

export const route = context =>
  context.route('**/api.bible-strong.app/**', request => {
    const { pathname, searchParams } = new URL(request.request().url())
    if (!pathname.endsWith('/verses')) return request.fulfill({ status: 404, json: {} })
    const wanted = (searchParams.get('references') ?? '').split(',')
    return request.fulfill({
      json: {
        resource: { kind: 'bible-text', versionId: VERSION, revision: 'film' },
        verses: Object.entries(VERSES)
          .filter(([key]) => wanted.includes(key))
          .map(([key, text]) => {
            const [book, chapter, number] = key.split('-').map(Number)
            return { book, chapter, number, text }
          }),
      },
    })
  })

if (process.argv[1].endsWith('strobi-ask.mjs'))
  await shoot({
    base: 'http://localhost:9191',
    out,
    lang,
    route,
    init: FR
      ? `window.__FILM__ = { conversations: [], query: 'naître de nouveau', reference: 'Jean 3' }`
      : `window.__FILM__ = { conversations: [], query: 'born again', reference: 'John 3' }`,
    shots: async ({ page, go, take, tap, until, scrollTo }) => {
      await go('/more?strobi=open', 9000)
      await page.addStyleTag({ content: STYLE })
      await page.evaluate(script => window.__BIBLE_STRONG_SCRIPTED_ANSWERS__(script), SCRIPT)
      const field = page.locator('.bs-assistant-input').last()
      const typing = Object.fromEntries(
        [...QUESTION].map((letter, index) => [24 + index * 2, () => page.keyboard.type(letter)])
      )
      const sent = 24 + QUESTION.length * 2 + 8
      await take(`strobi-ask-a`, 120, {
        at: { 12: () => tap(field), ...typing, [sent]: () => page.keyboard.press('Enter') },
      })
      // What Strobi reads, then its answer: the wait between the two is left out.
      const answer = page.getByText(FR ? 'Jésus répond' : 'Jesus is answering')
      await take(`strobi-ask-b`, 120, { at: { 45: () => until(answer) } })
      const followUp = page.getByText(FR ? 'Qui était Nicodème ?' : 'Who was Nicodemus?')
      await until(followUp)
      await take(`strobi-ask-c`, 120, {
        scrolls: [[20, 75, scrollTo(followUp, 500)]],
      })
    },
  })
