import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { describe, it } from 'node:test'

import { authorizeEmbedRequest, parseEmbedClients, type EmbedClient } from '../embedAccess'

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

const clients = parseEmbedClients(
  JSON.stringify([
    { client: 'open-site', keySha256: sha256('bs_open') },
    {
      client: 'narrow-site',
      keySha256: sha256('bs_narrow'),
      origins: ['https://ainsi-parle.example/'],
      versions: ['lsg', 'lxx-fr'],
    },
  ])
)

const passage = (key?: string, init: { origin?: string; version?: string; query?: boolean } = {}) =>
  new Request(
    `https://api.bible-strong.app/v1/embed/passage?ref=Jean%203:16&version=${init.version ?? 'LSG'}${
      key && init.query ? `&key=${key}` : ''
    }`,
    {
      headers: {
        ...(key && !init.query ? { 'x-api-key': key } : {}),
        ...(init.origin ? { origin: init.origin } : {}),
      },
    }
  )

const refusal = async (result: EmbedClient | Response) => {
  assert.ok(result instanceof Response)
  return { status: result.status, code: (await result.json()).code }
}

describe('embed API keys', () => {
  it('reads the secret, every page and every Bible allowed by default', () => {
    assert.deepEqual(clients, [
      { client: 'open-site', keySha256: sha256('bs_open'), origins: ['*'], versions: ['*'] },
      {
        client: 'narrow-site',
        keySha256: sha256('bs_narrow'),
        origins: ['https://ainsi-parle.example'],
        versions: ['LSG', 'LXX_FR'],
      },
    ])
  })

  it('lets no key in from a secret it cannot read, and says so', () => {
    const reasons: string[] = []
    assert.deepEqual(
      parseEmbedClients('not json', reason => reasons.push(reason)),
      []
    )
    assert.deepEqual(
      parseEmbedClients('{}', reason => reasons.push(reason)),
      []
    )
    assert.deepEqual(
      parseEmbedClients('[{"client":"x","keySha256":"plain-key"}]', reason => reasons.push(reason)),
      []
    )
    assert.deepEqual(parseEmbedClients(undefined), [])
    assert.equal(reasons.length, 3)
  })

  it('finds the client of a key given in the header or in the query', async () => {
    assert.equal(
      ((await authorizeEmbedRequest(passage('bs_open'), clients)) as EmbedClient).client,
      'open-site'
    )
    assert.equal(
      (
        (await authorizeEmbedRequest(
          passage('bs_open', { query: true, origin: 'https://anywhere.example', version: 'niv' }),
          clients
        )) as EmbedClient
      ).client,
      'open-site'
    )
  })

  it('refuses a missing or unknown key with 401', async () => {
    assert.deepEqual(await refusal(await authorizeEmbedRequest(passage(), clients)), {
      status: 401,
      code: 'API_KEY_MISSING',
    })
    assert.deepEqual(await refusal(await authorizeEmbedRequest(passage('bs_other'), clients)), {
      status: 401,
      code: 'API_KEY_INVALID',
    })
  })

  it('refuses with 403 a page or a Bible the entry of the key does not allow', async () => {
    const narrow = (init: { origin?: string; version?: string }) =>
      authorizeEmbedRequest(passage('bs_narrow', init), clients)
    assert.equal(
      ((await narrow({ origin: 'https://ainsi-parle.example', version: 'lxx-fr' })) as EmbedClient)
        .client,
      'narrow-site'
    )
    // A server names no page: its Bible alone is judged.
    assert.equal(((await narrow({ version: 'LSG' })) as EmbedClient).client, 'narrow-site')
    assert.deepEqual(await refusal(await narrow({ origin: 'https://other.example' })), {
      status: 403,
      code: 'API_KEY_FORBIDDEN',
    })
    assert.deepEqual(await refusal(await narrow({ version: 'NIV' })), {
      status: 403,
      code: 'API_KEY_FORBIDDEN',
    })
  })
})
