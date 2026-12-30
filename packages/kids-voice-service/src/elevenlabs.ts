import { RATE, type Letter, type Take } from './sound'

export const MODEL = 'eleven_v4_turbo'
/** What ElevenLabs asks for a character of a direction or of the text, in this model. */
export const CREDITS = 0.22
const LIMIT = 45_000

/** One piece of the answer: some sound, some letters, or both; the times count from its own start. */
type Message = {
  audio?: string | null
  audio_base64?: string | null
  alignment?: {
    chars: string[]
    char_start_times_ms: number[]
    char_durations_ms: number[]
  } | null
  error?: unknown
}

const bytesOf = (base64: string) => Uint8Array.from(atob(base64), letter => letter.charCodeAt(0))

/** Puts the pieces one after the other. */
export const joined = (messages: Message[]): Take => {
  const letters: Letter[] = []
  const pieces: Int16Array[] = []
  let length = 0
  for (const { audio, audio_base64: sound = audio, alignment } of messages) {
    const from = length / RATE
    alignment?.chars.forEach((text, index) => {
      const start = from + alignment.char_start_times_ms[index] / 1000
      letters.push({ text, start, end: start + alignment.char_durations_ms[index] / 1000 })
    })
    if (!sound) continue
    const bytes = bytesOf(sound)
    const piece = new Int16Array(bytes.buffer, 0, bytes.length >> 1)
    pieces.push(piece)
    length += piece.length
  }
  const samples = new Float32Array(length)
  let at = 0
  for (const piece of pieces) for (const sample of piece) samples[at++] = sample / 32768
  return { samples, letters }
}

/** Has a page read. Every call is paid for. */
export const read = ({
  text,
  voice,
  language,
  key,
  address,
}: Record<'text' | 'voice' | 'language' | 'key' | 'address', string>) =>
  new Promise<Take>((resolve, reject) => {
    const query = new URLSearchParams({
      model_id: MODEL,
      output_format: `pcm_${RATE}`,
      language_code: language,
      sync_alignment: 'true',
    })
    const socket = new WebSocket(`${address}?${query}`)
    const messages: Message[] = []
    const fail = (reason: string) => {
      clearTimeout(limit)
      reject(new Error(`KIDS_VOICE_READ: ${reason}`))
      socket.close()
    }
    const limit = setTimeout(() => fail('too long'), LIMIT)
    socket.addEventListener('open', () => {
      socket.send(JSON.stringify({ voices: [voice], xi_api_key: key }))
      socket.send(JSON.stringify({ inputs: [{ text, voice_id: voice }] }))
      socket.send(JSON.stringify({ close_socket: true }))
    })
    socket.addEventListener('message', ({ data }) => {
      const message: Message = JSON.parse(String(data))
      if (message.error) fail(JSON.stringify(message).slice(0, 300))
      else messages.push(message)
    })
    socket.addEventListener('error', () => fail('no connection'))
    socket.addEventListener('close', ({ code, reason }) => {
      clearTimeout(limit)
      if (code === 1000 && messages.length) resolve(joined(messages))
      else reject(new Error(`KIDS_VOICE_READ: ${code} ${reason}`))
    })
  })
