import assert from 'node:assert/strict'
import test from 'node:test'

import { exportJWK, generateKeyPair, SignJWT } from 'jose'

import { answer } from './answer'

const ORIGINAL = '<p>See him.</p>'

test('a translation is read with Premium only, kept already or not', async t => {
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k', alg: 'RS256', use: 'sig' }
  t.mock.method(globalThis, 'fetch', async (input: URL | string) => {
    const url = String(input)
    if (url.includes('googleapis')) return Response.json({ keys: [jwk] })
    if (url.includes('revenuecat'))
      return Response.json({ items: url.includes('/subscriber/') ? [{ expires_at: null }] : [] })
    assert.equal(url, 'https://api.test/v1/commentaries/mhc/en/chapters/43/3')
    return Response.json({ serializedComments: JSON.stringify({ 1: ORIGINAL }) })
  })
  const signed = (subject: string, issuer: string, audience: string) =>
    new SignJWT({})
      .setProtectedHeader({ alg: 'RS256', kid: 'k' })
      .setSubject(subject)
      .setIssuer(issuer)
      .setAudience(audience)
      .setExpirationTime('1h')
      .sign(privateKey)
  const appCheck = await signed('app', 'https://firebaseappcheck.googleapis.com/1', 'projects/1')
  const account = (uid: string) => signed(uid, 'https://securetoken.google.com/project', 'project')

  const kept = new Map<string, string>()
  let made = 0
  const env = {
    RESOURCES_API: 'https://api.test',
    FIREBASE_PROJECT: 'project',
    FIREBASE_APP_CHECK_PROJECT_NUMBER: '1',
    FIREBASE_APP_CHECK_ALLOWED_APP_IDS: 'app',
    REVENUECAT_API_KEY: 'secret',
    TRANSLATIONS: {
      get: async (key: string) => (kept.has(key) ? { body: kept.get(key) } : null),
    },
    TRANSLATING_RATE_LIMITER: { limit: async () => ({ success: true }) },
    SECTIONS: {
      idFromName: (name: string) => name,
      get: () => ({
        translate: async (_: unknown, key: string, content: string) => {
          assert.equal(content, ORIGINAL)
          made += 1
          kept.set(key, '{"content":"kept"}')
          return { content: 'made', model: 'model' }
        },
      }),
    },
  } as unknown as Env
  const from = async (uid?: string, application = true) =>
    answer(
      new Request('https://service.test/v1/de/mhc/en/43/3/1-1', {
        headers: {
          ...(application ? { 'X-Firebase-AppCheck': appCheck } : {}),
          ...(uid ? { Authorization: `Bearer ${await account(uid)}` } : {}),
        },
      }),
      env,
      { waitUntil: () => undefined }
    )
  const refused = async () => {
    assert.equal((await from('subscriber', false)).status, 401)
    assert.equal((await from()).status, 403)
    assert.equal((await from('visitor')).status, 403)
  }

  await refused()
  assert.equal(made, 0)
  assert.equal(((await (await from('subscriber')).json()) as { content: string }).content, 'made')
  await refused()
  const again = await from('subscriber')
  assert.equal(((await again.json()) as { content: string }).content, 'kept')
  assert.equal(again.headers.get('cache-control'), 'private, no-store')
  assert.equal(made, 1)
})
