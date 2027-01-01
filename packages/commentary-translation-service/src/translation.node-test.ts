import assert from 'node:assert/strict'
import test from 'node:test'

import { askedBy, keptAt } from './address'
import type { Request } from './claude'
import { translateSection, type Making, type Tries } from './making'
import { partsOfSection, restored, type Piece } from './pieces'

const piecesOf = (html: string) =>
  partsOfSection(html).filter((part): part is Piece => typeof part !== 'string')
const whole = (html: string, translated = (text: string) => text) =>
  partsOfSection(html)
    .map(part => (typeof part === 'string' ? part : restored(part, translated(part.text))))
    .join('')

const REF = '<a class="bible-ref" href="bible://John.7.50" data-osis="John.7.50">John 7:50</a>'

/** As the works really are: blocks, none, tags of old programs, tags that cross or never close. */
const WORKS = {
  barnes: `<p><b>A man of the Pharisees - </b>A Pharisee. See ${REF}.</p><p><b>A ruler - </b>One of the “Sanhedrin.”</p>\n\n<p></p>`,
  calvin: '<strong>1.</strong> <em>Now there was a man.</em> In the person of Nicodemus, see him.',
  darby: "1:2 <FI>He<Fi> (c-1) In John, the personal pronoun <FI>ekeinos<Fi> ('he,' &amp;c.).",
  fourfold: `<FU>#${REF}|<Fu> XXIV. JESUS ATTENDS. <FB>Now there was a man<Fb> <FB>the Jews.<Fb> He is named.`,
  rwp: '<catchWord>Now</catchWord> (<foreign xml:lang="grc">δε</foreign>). So often in John it is so.',
  geneva:
    'He cannot see the kingdom.<br /> (2) The beginning of Christianity<br />consists in this.',
  scofield:
    '<strong>born again</strong> <list> <item type="x">(1) The necessity of it.</item></list>',
  broken: '<p>A word <em>begun</p><p>and ended</em> there. <!-- a > note --></p>',
}

test('a section whose words come back as they left is the section itself', () => {
  for (const [work, html] of Object.entries(WORKS)) assert.equal(whole(html), html, work)
})

test('blocks stay here, and tags leave as marks', () => {
  assert.deepEqual(
    piecesOf(WORKS.barnes).map(({ text }) => text),
    [
      '<x1>A man of the Pharisees - </x1>A Pharisee. See <x2>John 7:50</x2>.',
      '<x1>A ruler - </x1>One of the “Sanhedrin.”',
    ]
  )
  assert.deepEqual(
    piecesOf(WORKS.geneva).map(({ text }) => text),
    ['He cannot see the kingdom.', '(2) The beginning of Christianity<x1/>consists in this.']
  )
  assert.deepEqual(piecesOf('<p>12:3</p> — <b>4</b>'), [])
})

test('entities are words for the model, and markup again in the page', () => {
  const html = '<p>One of the &ldquo;Sanhedrin,&rdquo; &amp;c. 2 &lt; 3</p>'
  assert.equal(piecesOf(html)[0].text, 'One of the “Sanhedrin,” &c. 2 < 3')
  assert.equal(whole(html), '<p>One of the “Sanhedrin,” &amp;c. 2 &lt; 3</p>')
})

test('a translation moves its marks, and keeps their tags', () => {
  const html = whole(WORKS.calvin, () => '<x2>Nun war da ein Mensch.</x2> <x1>1.</x1> In Nikodemus')
  assert.equal(html, '<em>Nun war da ein Mensch.</em> <strong>1.</strong> In Nikodemus')
})

test('a translation that cannot be trusted is refused', () => {
  const [piece] = piecesOf(`<p>See <b>him</b> at ${REF}.</p>`)
  assert.ok(restored(piece, 'Siehe <x1>ihn</x1> in <x2>Joh 7,50</x2>.'))
  for (const wrong of [
    'Siehe <x1>ihn</x1>.',
    'Siehe <x1>ihn</x1> <x1>ihn</x1> in <x2>Joh 7,50</x2>.',
    'Siehe <x1>ihn <x2>in</x1> Joh 7,50</x2>.',
    'Siehe <x1/>ihn in <x2>Joh 7,50</x2>.',
    'Siehe <x1>ihn</x1> in <x2>Joh 7,50</x2> <x3/>.',
    '<x1></x1><x2></x2>',
  ])
    assert.equal(restored(piece, wrong), undefined, wrong)
  const [long] = piecesOf('In the person of Nicodemus the Evangelist now exhibits. '.repeat(4))
  assert.equal(restored(long, 'Nikodemus.'), undefined)
  assert.equal(restored(long, 'Nikodemus. '.repeat(200)), undefined)
})

test('a tag made up by the model is shown as words', () => {
  const [piece] = piecesOf('<p>See him.</p>')
  assert.equal(
    restored(piece, 'Siehe <a href="https://else.test">ihn</a> & mehr'),
    'Siehe &lt;a href="https://else.test"&gt;ihn&lt;/a&gt; &amp; mehr'
  )
})

const SENTENCE = 'This man came to Jesus by night, comp. Rom. 3:2, as St. Paul would say it later. '

test('a long run without blocks is cut where sentences end', () => {
  const html = `<h4>Title</h4> ${SENTENCE.repeat(60)}<em>end</em>`
  const pieces = piecesOf(html)
  assert.ok(pieces.length >= 4)
  for (const { text } of pieces.slice(1, -1)) assert.match(text, /^This .* later\.$/u)
  assert.equal(whole(html), html)
})

/** A model that says each word in capitals, and what was asked of it. */
const workshop = (over: Partial<Making> = {}) => {
  const asked: Request[] = []
  const kept = new Map<number, string[]>()
  const progress: string[] = []
  let tries: Tries | undefined
  let time = Date.parse('2027-01-01T10:00:00Z')
  const make = (again: Partial<Making> = {}) =>
    translateSection({
      content: `<p>${SENTENCE.repeat(30)}</p>`.repeat(5),
      source: 'en',
      target: 'de',
      work: 'A work',
      model: 'model',
      translate: async request => {
        asked.push(request)
        return { texts: request.texts.map(text => text.replaceAll('night', 'Nacht')) }
      },
      allow: async () => true,
      tries: { get: async () => tries, put: async value => (tries = value) },
      batches: {
        get: async index => kept.get(index),
        put: async (index, texts) => kept.set(index, texts),
      },
      onProgress: ({ done, total }) => progress.push(`${done}/${total}`),
      now: () => time,
      ...over,
      ...again,
    })
  return { make, asked, kept, progress, later: (wait: number) => (time += wait) }
}

test('a section is translated in parts, each told what comes before it', async () => {
  const { make, asked, progress } = workshop()
  const made = await make()
  assert.ok(typeof made !== 'string')
  assert.equal(made.content, `<p>${SENTENCE.repeat(30).replaceAll('night', 'Nacht')}</p>`.repeat(5))
  assert.ok(asked.length >= 4)
  assert.ok(asked.every(({ texts }) => texts.join('').length <= 3000))
  assert.equal(asked[0].before, '')
  assert.match(asked[1].before, /later\.$/u)
  assert.equal(progress.at(-1), `${asked.length}/${asked.length}`)
})

test('only what came back wrong is asked for again', async () => {
  const { make, asked } = workshop({ content: '<p>See <b>him</b>.</p><p>Go there.</p>' })
  const made = await make({
    translate: async request => {
      asked.push(request)
      return { texts: asked.length === 1 ? ['Siehe ihn.', 'Geh hin.'] : ['Siehe <x1>ihn</x1>.'] }
    },
  })
  assert.deepEqual(made, { model: 'model', content: '<p>Siehe <b>ihn</b>.</p><p>Geh hin.</p>' })
  assert.deepEqual(asked[1].texts, ['See <x1>him</x1>.'])
})

test('an answer whose texts are shifted is asked for again, whole', async () => {
  const content = `<h4>Chapter 23</h4><p>${SENTENCE.repeat(4)}</p><p>${SENTENCE.repeat(4)}</p>`
  const [title, first] = piecesOf(content).map(({ text }) => text)
  for (const wrong of [[first, first, first], [], [title, first]]) {
    const { make, asked } = workshop({ content })
    const made = await make({
      translate: async request => {
        asked.push(request)
        return { texts: asked.length === 1 ? wrong : request.texts }
      },
    })
    assert.ok(typeof made !== 'string')
    assert.equal(made.content.replace(/\s+/gu, ' '), content.replace(/\s+/gu, ' '))
    assert.equal(asked.length, 2)
    assert.equal(asked[1].texts.length, 3)
  }
})

test('a section that failed rests, then pays only for what is missing', async () => {
  const { make, asked, kept, later } = workshop()
  let calls = 0
  const failing = make({
    translate: async ({ texts }) => {
      calls += 1
      if (calls === 3) throw new Error('down')
      return { texts }
    },
  })
  await assert.rejects(failing, /down/u)
  const spared = kept.size
  assert.ok(spared >= 2)
  assert.equal(await make(), 'failed')
  later(61_000)
  assert.ok(typeof (await make()) !== 'string')
  assert.equal(asked.length, kept.size - spared)
})

test('a section is tried three times a day', async () => {
  const { make, later } = workshop()
  const translate = async () => Promise.reject(new Error('down'))
  for (let day = 0; day < 3; day += 1) {
    await assert.rejects(make({ translate }))
    later(61_000)
  }
  assert.equal(await make(), 'limit')
  later(24 * 3600_000)
  assert.ok(typeof (await make()) !== 'string')
})

test('beyond the letters of the day nothing is sent', async () => {
  const { make, asked } = workshop({ allow: async () => false })
  assert.equal(await make(), 'limit')
  assert.equal(asked.length, 0)
})

test('a section has an address, when its work may be translated', async () => {
  const asked = askedBy('/v1/pt/mhc/en/43/3/1-21')
  assert.equal(asked?.sectionId, 'mhc-en-43-3-1-21')
  assert.equal(askedBy('/v1/pt/mhc/en/43/3/1-21-2')?.sectionId, 'mhc-en-43-3-1-21-2')
  for (const path of [
    '/v1/en/mhc/en/43/3/1-21',
    '/v1/ja/mhc/en/43/3/1-21',
    '/v1/pt/mhc/fr/43/3/1-21',
    '/v1/pt/sdabc/en/43/3/1-1',
    '/v1/pt/nothing/en/43/3/1-1',
    '/v1/fr/barnes/en/43/3/1-1',
    '/v1/pt/mhc/en/43/3',
  ])
    assert.equal(askedBy(path), undefined, path)
  assert.ok(asked)
  const key = await keptAt(asked, 'One')
  assert.match(key, /^pt\/mhc\/mhc-en-43-3-1-21\.[0-9a-f]{20}\.json$/u)
  assert.equal(await keptAt(asked, 'One'), key)
  assert.notEqual(await keptAt(asked, 'Two'), key)
})
