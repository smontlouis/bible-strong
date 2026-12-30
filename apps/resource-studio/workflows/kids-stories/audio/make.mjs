// Sends a batch (order.py) to ElevenLabs: node --env-file=<.env> make.mjs <batch.json> <folder>
// One paid request per missing file, never made twice. result.json keeps the hash and cost of each.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const [batch, out] = process.argv.slice(2)
const { voices = [], sounds = [] } = JSON.parse(await readFile(batch, 'utf8'))
const API = 'https://api.elevenlabs.io/v1'
const headers = { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' }
await mkdir(out, { recursive: true })
const resultFile = `${out}/result.json`
const result = existsSync(resultFile) ? JSON.parse(await readFile(resultFile, 'utf8')) : {}

const keep = async (file, bytes, facts) => {
  await writeFile(`${out}/${file}`, bytes)
  result[file] = { sha256: createHash('sha256').update(bytes).digest('hex'), ...facts }
  await writeFile(resultFile, JSON.stringify(result, null, 1))
}

// ElevenLabs sends the voice as bare samples: nothing is lost before the only encoding, the one of build.py.
const flac = samples =>
  execFileSync('ffmpeg', ['-v', 'error', '-f', 's16le', '-ar', '48000', '-ac', '1', '-i', '-', '-f', 'flac', '-'], {
    input: samples,
    maxBuffer: 1 << 28,
  })

const post = async (path, body, file, format = 'mp3_44100_128') => {
  for (let attempt = 1; ; attempt++) {
    const answer = await fetch(`${API}/${path}?output_format=${format}`, { method: 'POST', headers, body: JSON.stringify(body) })
    if (answer.ok) return answer
    const reason = (await answer.text()).slice(0, 300)
    if (answer.status !== 429 || attempt === 6) return void console.log(`${file}: FAILED ${answer.status} ${reason}`)
    await new Promise(resolve => setTimeout(resolve, 5000 * attempt))
  }
}

const makeVoice = async ({ file, voice, language, text }) => {
  if (existsSync(`${out}/${file}.flac`)) return
  const answer = await post(`text-to-speech/${voice}/stream/with-timestamps`, { text, model_id: 'eleven_v4', language_code: language }, file, 'pcm_48000')
  if (!answer) return
  const lines = (await answer.text()).split('\n').map(line => line.replace(/^data:\s*/, '').trim())
  const chunks = lines.filter(line => line.startsWith('{')).map(line => JSON.parse(line))
  const alignment = chunks.map(chunk => chunk.alignment).filter(Boolean)
  const same = alignment.flatMap(({ characters }) => characters).join('') === text
  const cost = Number(answer.headers.get('character-cost'))
  await keep(`${file}.json`, Buffer.from(JSON.stringify(alignment)), { same })
  const sound = Buffer.concat(chunks.map(chunk => Buffer.from(chunk.audio_base64 ?? '', 'base64')))
  await keep(`${file}.flac`, flac(sound), { cost, same })
  console.log(`${file}: made, ${cost} credits${same ? '' : ', ANOTHER TEXT'}`)
}

const makeSound = async ({ id, seconds, prompt, loop }) => {
  if (existsSync(`${out}/${id}.mp3`)) return
  const answer = id.startsWith('m-')
    ? await post('music', { model_id: 'music_v2_5', prompt, music_length_ms: seconds * 1000, force_instrumental: true }, id)
    : await post('sound-generation', { model_id: 'eleven_text_to_sound_v3', text: prompt, duration_seconds: seconds, loop, prompt_influence: 0.4 }, id)
  if (!answer) return
  const cost = Number(answer.headers.get('character-cost'))
  await keep(`${id}.mp3`, Buffer.from(await answer.arrayBuffer()), { cost })
  console.log(`${id}: made, ${cost} credits`)
}

const run = (list, work, hands) =>
  Promise.all(Array.from({ length: hands }, async () => { while (list.length) await work(list.shift()) }))
await run(voices, makeVoice, 3)
await Promise.all([
  // ElevenLabs composes two musics at a time, no more.
  run(sounds.filter(({ id }) => id.startsWith('m-')), makeSound, 2),
  run(sounds.filter(({ id }) => !id.startsWith('m-')), makeSound, 3),
])
console.log(`${Object.values(result).reduce((sum, { cost = 0 }) => sum + cost, 0)} credits for this folder`)
