// Stands for the AI gateway and for the Resource API, to try the service without a key and for nothing:
// each segment comes back with the language in front, after a second. See the README.
import { createServer } from 'node:http'

const sentence =
  'This man came to Jesus by night, for he was a ruler, and feared the others later. '
const comments = {
  1: `<h4>The visit</h4><p><b>A man of the Pharisees - </b>See <a class="bible-ref" href="bible://John.7.50" data-osis="John.7.50">John 7:50</a>.</p>`,
  2: `<p>${sentence.repeat(20)}</p>`.repeat(12),
}

createServer(async (request, response) => {
  if (request.method === 'GET') {
    response.setHeader('content-type', 'application/json')
    return response.end(JSON.stringify({ serializedComments: JSON.stringify(comments) }))
  }
  let body = ''
  for await (const chunk of request) body += chunk
  const { messages, model } = JSON.parse(body)
  const [, target] = /to ([A-Za-z ]+)\. The work/u.exec(messages[0].content) ?? []
  const segments = JSON.parse(messages[0].content.split('The segments:\n')[1])
  console.log(`${segments.length} segments for ${model}`)
  await new Promise(resolve => setTimeout(resolve, Number(process.env.WAIT ?? 1000)))
  const text = JSON.stringify({
    translations: segments.map(({ segment, text }) => ({ segment, text: `[${target}] ${text}` })),
  })
  response.setHeader('content-type', 'text/event-stream')
  const usage = { input_tokens: 1, output_tokens: 1 }
  for (const event of [
    {
      type: 'message_start',
      message: { id: 'm', type: 'message', role: 'assistant', model, content: [], usage },
    },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } },
    { type: 'content_block_stop', index: 0 },
    { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage },
    { type: 'message_stop' },
  ])
    response.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`)
  response.end()
}).listen(8797, () => console.log('http://127.0.0.1:8797'))
