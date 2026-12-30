import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import { exportJWK, generateKeyPair, SignJWT } from 'jose'

import { askedBy, pageKey, soundKey } from './address'
import { joined } from './elevenlabs'
import { encode } from './encode'
import { describe, tellable } from './page'
import { loudnessOf } from './loudness'
import { makePage, type Media, type Tries } from './making'
import { hasPremium, holdsPremium, isFree } from './premium'
import { asked, wordsOf } from './script'
import { calmsOf, LOUDNESS, pageOf, RATE, realigned, type Letter, type Take } from './sound'

const near = (value: number, wanted: number, within = 0.06) =>
  assert.ok(Math.abs(value - wanted) <= within, `${value} is not about ${wanted}`)

const PAGE = '[calm] Er ruft.{croa} [curious] Und {rabe}dann? Stille.'

/** A voice that hums each word at its second, with letters told `late` after the third word. */
const humming = (late = 0) => {
  const words: [string, number, number][] = [
    ['[calm] ', 0, 0],
    ['Er ', 0.5, 0.8],
    ['ruft. ', 0.8, 1.4],
    ['[curious] ', 1.8, 1.8],
    ['Und ', 1.8, 2.1],
    ['dann? ', 2.1, 2.6],
    ['Stille.', 3, 3.6],
  ]
  const samples = new Float32Array(4 * RATE)
  const letters: Letter[] = []
  for (const [word, from, to] of words) {
    for (let at = Math.round(from * RATE); at < to * RATE; at += 1)
      samples[at] = 0.3 * Math.sin((at * 2 * Math.PI * 220) / RATE)
    const said = word.trim().length
    const shift = from >= 1.8 ? late : 0
    ;[...word].forEach((text, index) => {
      const start = from + ((to - from) * Math.min(index, said)) / said + shift
      letters.push({ text, start, end: index < said - 2 ? start + (to - from) / said : to + shift })
    })
  }
  return { samples, letters }
}

test('the voice is given its directions, and never the marks', () => {
  assert.equal(asked(PAGE), '[calm] Er ruft. [curious] Und dann? Stille.')
  assert.deepEqual(wordsOf(PAGE).slice(1, 4), [
    { word: 'ruft.', before: [], after: ['croa'] },
    { word: 'Und', before: [], after: [] },
    { word: 'dann?', before: ['rabe'], after: [] },
  ])
})

test('the silences of a voice are found between its words', () => {
  const calms = calmsOf(humming().samples)
  assert.equal(calms.length, 2)
  near(calms[0][0], 1.4)
  near(calms[0][1], 1.8)
})

test('letters told late come back to the words they belong to', () => {
  const { samples, letters } = humming(0.5)
  const calms = calmsOf(samples)
  const moved = realigned(letters, calms).letters
  const starts = humming().letters
  near(
    moved.findLast(({ text }) => text === 'S')!.start,
    starts.findLast(({ text }) => text === 'S')!.start
  )
  near(moved.find(({ text }) => text === 'U')!.start, 1.8)
})

test('a page waits after its sentences, and its marks follow', () => {
  const made = pageOf(humming(0.5))
  const told = describe(PAGE, made, ['croa'])
  // The first word comes at 0.6 s; each silence of 0.4 s after a sentence is brought to 0.8.
  assert.equal(told.said[0], 0.6)
  near(told.said[1], 3.6 - 0.5 + 0.6 + 0.8)
  near(told.seconds, told.said[1] + 0.7)
  // The voice stops in the silence, and the other mark falls on its word.
  assert.ok(told.marks.croa > 1.5 && told.marks.croa < 2.3, String(told.marks.croa))
  near(told.marks.rabe, 2.1 - 0.5 + 0.6 + 0.4)
  assert.equal(told.words.length, 5)
  near(told.words.reduce((sum, step) => sum + step, 0) / 20, 3 - 0.5 + 0.6 + 0.8)
})

test('a page read softly is as loud as the others, and its cries stay under the highest level', () => {
  const { samples, letters } = humming()
  // The reference of the measure: a pure sound of 997 Hz, at full scale, is at -3.01 LUFS.
  const pure = Float32Array.from({ length: 5 * RATE }, (_, at) =>
    Math.sin((at * 2 * Math.PI * 997) / RATE)
  )
  near(loudnessOf(pure), -3.01, 0.05)
  for (const volume of [0.02, 0.2, 2]) {
    const soft = samples.map(sample => sample * volume)
    // A cry, thirty times louder than the rest.
    for (let at = 0.9 * RATE; at < 0.92 * RATE; at += 1) soft[at] *= 30
    const made = pageOf({ samples: soft, letters }).samples
    near(loudnessOf(made), LOUDNESS, 0.3)
    assert.ok(made.every(sample => Math.abs(sample) <= 1))
  }
})

test('a sound added after the last word is left out', () => {
  const { samples, letters } = humming()
  for (let at = 3.85 * RATE; at < 3.95 * RATE; at += 1) samples[at] = 0.3 * Math.sin(at / 20)
  near(describe(PAGE, pageOf({ samples, letters }), []).seconds, 3.1 + 0.6 + 0.8 + 0.7, 0.1)
})

test('a hard passage goes from its first word to the next one', () => {
  const { samples, letters } = humming()
  const { hard, marks } = describe(PAGE, { samples, letters }, [], [[2, 4]])
  assert.deepEqual(hard, [[1.8, 3]])
  near(marks.croa, 1.44)
})

test('another text than the one asked for is refused', () => {
  assert.throws(() => describe('Er schweigt.', humming(), []), /KIDS_VOICE_TEXT/)
})

test('the pieces of an answer follow each other, each with its own clock', () => {
  const second = Buffer.from(new Int16Array(RATE).fill(16384).buffer).toString('base64')
  const alignment = { chars: ['a'], char_start_times_ms: [250], char_durations_ms: [100] }
  const { samples, letters } = joined([
    { audio: second, alignment },
    { audio: null, alignment: null },
    { audio_base64: second, alignment },
  ])
  assert.equal(samples.length, 2 * RATE)
  assert.equal(samples[0], 0.5)
  assert.deepEqual(
    letters.map(({ start }) => start),
    [0.25, 1.25]
  )
})

test('a page has an address, which changes with its own text only', async () => {
  assert.deepEqual(askedBy('/v1/de/elie-1/2'), { language: 'de', story: 'elie-1', page: 2 })
  for (const wrong of ['/', '/v1/de/elie-1', '/v1/de/elie-1/0', '/v1/de/..%2F/1', '/v1/deu/a/1'])
    assert.equal(askedBy(wrong), undefined, wrong)
  const script = (...pages: string[]) => ({
    voice: 'v',
    stories: { a: { pages, waits: [] } },
  })
  const page = { language: 'de', story: 'a', page: 1 }
  const key = await pageKey(script('Eins.', 'Zwei.'), page)
  assert.match(key!, /^kids\/told\/de\/a-1\.[0-9a-f]{12}\.json$/)
  assert.equal(await pageKey(script('Eins.', 'Drei.'), page), key)
  assert.notEqual(await pageKey(script('Null.', 'Zwei.'), page), key)
  assert.equal(await pageKey(script('Eins.'), { ...page, page: 2 }), undefined)
  assert.equal(await pageKey(script('Eins.'), { ...page, story: 'b' }), undefined)
  assert.equal(soundKey(page, ['abc', 1]), 'kids/files/l/de/a-1.abc.mp3')
  assert.equal(soundKey(page, ['abc', 1], 'low/'), 'kids/files/l/de/low/a-1.abc.mp3')
})

test('the first story of a series is for everyone, the others for Premium', () => {
  assert.ok(isFree('rois-1'))
  assert.ok(!isFree('rois-11'))
  assert.ok(holdsPremium({ items: [{ expires_at: null }] }, 1000))
  assert.ok(holdsPremium({ items: [{ expires_at: 1001 }] }, 1000))
  assert.ok(!holdsPremium({ items: [{ expires_at: 1000 }] }, 1000))
  assert.ok(!holdsPremium({ items: [] }, 1000))
})

test('Premium is asked of RevenueCat, for the account whose token is genuine', async t => {
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const asked: string[] = []
  t.mock.method(globalThis, 'fetch', async (input: URL | string) => {
    const url = String(input)
    if (url.includes('googleapis'))
      return Response.json({
        keys: [{ ...(await exportJWK(publicKey)), kid: 'k', alg: 'RS256', use: 'sig' }],
      })
    asked.push(url)
    if (url.includes('/unknown/')) return new Response(null, { status: 404 })
    if (url.includes('/broken/')) return new Response(null, { status: 500 })
    return Response.json({ items: url.includes('/reader/') ? [{ expires_at: null }] : [] })
  })
  const from = async (uid: string, project = 'app', key = privateKey) => {
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: 'RS256', kid: 'k' })
      .setSubject(uid)
      .setIssuer(`https://securetoken.google.com/${project}`)
      .setAudience(project)
      .setExpirationTime('1h')
      .sign(key)
    const headers = { Authorization: `Bearer ${token}` }
    return hasPremium(new Request('https://voices.test', { headers }), 'app', 'secret')
  }
  assert.equal(await hasPremium(new Request('https://voices.test'), 'app', 'secret'), false)
  assert.equal(await from('reader', 'another'), false)
  assert.equal(await from('reader', 'app', (await generateKeyPair('RS256')).privateKey), false)
  assert.equal(asked.length, 0)
  assert.equal(await from('reader'), true)
  assert.equal(await from('reader'), true)
  assert.equal(asked.length, 1)
  assert.equal(await from('visitor'), false)
  assert.equal(await from('visitor'), false)
  assert.equal(asked.length, 3)
  assert.equal(await from('unknown'), false)
  await assert.rejects(from('broken'))
})

test('a page that could not be told is known before it is read', () => {
  tellable(PAGE)
  tellable('[calm] [curious] „Wer ruft?“')
  assert.throws(() => tellable('[calm] „[curious] Wer ruft?“'), /KIDS_VOICE_TEXT/)
})

/** The making of a page, whose readings are counted: each one is paid for. */
const workshop = () => {
  const bucket = new Map<string, string | ArrayBufferView>()
  const state = { now: Date.parse('2026-12-30T10:00:00Z'), readings: 0, full: false, spent: 0 }
  let tries: Tries | undefined
  let answer: () => Take = () => humming()
  const unsaved = {}
  const media: Media = {
    get: async key => {
      const value = bucket.get(key)
      if (value === undefined) return null
      const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value
      return {
        json: async () => JSON.parse(String(value)),
        arrayBuffer: async () =>
          new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength).slice().buffer,
      }
    },
    put: async (key, value) => {
      if (state.full) throw new Error('the bucket is out')
      bucket.set(key, value)
    },
  }
  const make = () =>
    makePage({
      asked: { language: 'de', story: 'elie-1', page: 1 },
      key: 'kids/told/page.json',
      media,
      script: { voice: 'lola', stories: { 'elie-1': { pages: [PAGE], waits: [] } } },
      read: async () => {
        state.readings += 1
        return answer()
      },
      encode: async (_, quality) => new Uint8Array(quality === 'light' ? [1] : [1, 2, 3]),
      allow: async credits => {
        state.spent += credits
        return state.spent <= 100
      },
      tries: { get: async () => tries, put: async next => (tries = next) },
      unsaved,
      now: () => state.now,
    })
  return { bucket, state, make, answers: (next: () => Take) => (answer = next) }
}
const later = (state: { now: number }, minutes: number) => (state.now += minutes * 60_000)

test('a page is paid for once, even when it must be made again', async () => {
  const { bucket, state, make } = workshop()
  const first = await make()
  assert.deepEqual(await make(), first)
  bucket.delete('kids/told/page.json')
  assert.deepEqual(await make(), first)
  assert.equal(state.readings, 1)
  assert.ok(typeof first === 'object' && first.light[1] < first.file[1])
  const lighter = [...bucket.keys()].filter(key => key.includes('/low/'))
  assert.equal(lighter.length, 1)
})

test('a page that could not be kept is not read again', async () => {
  const { state, make } = workshop()
  state.full = true
  await assert.rejects(make(), /out/)
  state.full = false
  assert.equal(typeof (await make()), 'object')
  assert.equal(state.readings, 1)
})

test('a reading that fails is tried again later, and a few times a day', async () => {
  const { state, make, answers } = workshop()
  answers(() => {
    throw new Error('KIDS_VOICE_READ: 1006')
  })
  await assert.rejects(make())
  assert.equal(await make(), 'unread')
  assert.equal(state.readings, 1)
  for (let minute = 0; minute < 30; minute += 1) {
    later(state, 1)
    await make().catch(() => undefined)
  }
  assert.equal(state.readings, 3)
  assert.equal(await make(), 'limit')
  later(state, 24 * 60)
  answers(() => humming())
  assert.equal(typeof (await make()), 'object')
  assert.equal(state.readings, 4)
})

test('a page the voice always misreads is given up for good', async () => {
  const { state, make, answers } = workshop()
  answers(() => ({ ...humming(), letters: [{ text: 'x', start: 0, end: 1 }] }))
  for (let day = 0; day < 10; day += 1) {
    await make().catch(() => undefined)
    later(state, 24 * 60)
  }
  assert.equal(state.readings, 4)
})

test('beyond the credits of the day nothing is read', async () => {
  const { state, make } = workshop()
  state.spent = 100
  assert.equal(await make(), 'limit')
  assert.equal(state.readings, 0)
})

test('a page exists light too, for a slow connection', async () => {
  const lame = await readFile(
    new URL('../node_modules/wasm-media-encoders/wasm/mp3.wasm', import.meta.url)
  )
  const module = new Uint8Array(lame).buffer
  const { samples } = humming()
  near((await encode(samples, module, 'usual')).length / 16_000, 4, 0.2)
  near((await encode(samples, module, 'light')).length / 6_000, 4, 0.2)
})
