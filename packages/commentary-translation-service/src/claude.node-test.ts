import assert from 'node:assert/strict'
import test from 'node:test'

import type Anthropic from '@anthropic-ai/sdk'

import { translateWith, UntranslatedError } from './claude'

const saying = (segments: number[], stop = 'end_turn') => {
  const text = JSON.stringify({
    translations: segments.map(segment => ({ segment, text: `t${segment}` })),
  })
  const message = { stop_reason: stop, model: 'm', usage: {}, content: [{ type: 'text', text }] }
  const stream = () => ({ finalMessage: async () => message })
  return { messages: { stream } } as unknown as Anthropic
}
const ask = (client: Anthropic) => {
  const translate = translateWith(client, 'model')
  return translate({ source: 'en', target: 'fr', work: 'W', before: '', texts: ['a', 'b', 'c'] })
}

test('an answer is taken only with one translation for each text', async () => {
  assert.deepEqual((await ask(saying([1, 2, 3]))).texts, ['t1', 't2', 't3'])
  for (const segments of [
    [1, 2],
    [1, 3],
    [1, 2, 2],
    [1, 2, 3, 4],
    [2, 1, 3],
  ])
    assert.deepEqual((await ask(saying(segments))).texts, [], String(segments))
})

test('an answer that was stopped is a failure', async () => {
  await assert.rejects(ask(saying([1, 2, 3], 'refusal')), UntranslatedError)
})
