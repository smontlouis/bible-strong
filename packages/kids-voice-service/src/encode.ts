import { createEncoder } from 'wasm-media-encoders'

import { RATE } from './sound'

/** As the voices made ahead, one channel: 128 kbit/s, or 48 for a slow connection. */
const QUALITIES = {
  usual: { bitrate: 128 },
  light: { bitrate: 48, outputSampleRate: 24_000 },
} as const

export const encode = async (
  samples: Float32Array,
  lame: WebAssembly.Module | ArrayBuffer,
  quality: keyof typeof QUALITIES = 'usual'
) => {
  const encoder = await createEncoder('audio/mpeg', lame)
  encoder.configure({ channels: 1, sampleRate: RATE, ...QUALITIES[quality] })
  // The encoder gives its own memory back: each part is copied before the next.
  const parts = [encoder.encode([samples]).slice(), encoder.finalize().slice()]
  const file = new Uint8Array(parts[0].length + parts[1].length)
  file.set(parts[0])
  file.set(parts[1], parts[0].length)
  return file
}
