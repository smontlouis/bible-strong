import { createEncoder } from 'wasm-media-encoders'

import { RATE } from './sound'

/** As the voices made ahead: 128 kbit/s, one channel. */
export const encode = async (samples: Float32Array, lame: WebAssembly.Module | ArrayBuffer) => {
  const encoder = await createEncoder('audio/mpeg', lame)
  encoder.configure({ channels: 1, sampleRate: RATE, bitrate: 128 })
  // The encoder gives its own memory back: each part is copied before the next.
  const parts = [encoder.encode([samples]).slice(), encoder.finalize().slice()]
  const file = new Uint8Array(parts[0].length + parts[1].length)
  file.set(parts[0])
  file.set(parts[1], parts[0].length)
  return file
}
