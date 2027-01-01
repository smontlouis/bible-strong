import assert from 'node:assert/strict'
import test from 'node:test'

import { exportJWK, generateKeyPair, SignJWT } from 'jose'

import { comesFromTheApp } from './appCheck'
import { answerWithCors } from './cors'
import { hasPremium, holdsPremium } from './premium'

test('Premium ends with its date', () => {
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

test('a request without a proof of the application is refused', async () => {
  const request = new Request('https://service.test')
  assert.equal(await comesFromTheApp(request, '1', 'app'), false)
  assert.equal(await comesFromTheApp(request, '1', '*'), true)
})

test('only the web applications may read an answer', async () => {
  const from = (origin: string, method = 'GET') =>
    answerWithCors(
      new Request('https://service.test', { method, headers: { origin } }),
      'https://web.test,http://localhost:9090',
      async () => new Response('told')
    )
  const known = await from('https://web.test')
  assert.equal(known.headers.get('access-control-allow-origin'), 'https://web.test')
  assert.equal(await known.text(), 'told')
  assert.equal((await from('https://else.test')).headers.get('access-control-allow-origin'), null)
  const asked = await from('http://localhost:9090', 'OPTIONS')
  assert.equal(asked.status, 204)
  assert.match(asked.headers.get('access-control-allow-headers') ?? '', /x-firebase-appcheck/)
})
