#!/usr/bin/env node
// Publishes the changelog written in `changelog/` (see changelog/README.md) to the Firestore
// `news` collection that the app reads.
//
//   yarn changelog:publish                 shows what would change, writes nothing
//   yarn changelog:publish --publish       writes the new and changed entries
//   yarn changelog:publish --publish --legacy
//                                          also copies the new messages to the old `changelog`
//                                          collection, for the app versions before the page
//
// Nothing is ever deleted: an entry gone from the folder is only reported.
// Auth: the Firebase CLI's own login on this computer (`firebase login`).
import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  decodeFirestore,
  encodeFirestore,
  legacyDocument,
  readBundledCovers,
  readChangelog,
  sameDocument,
} from './lib/changelog.mjs'

const PROJECT = 'bible-strong-app'
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`
// The Firebase CLI's public OAuth client (firebase-tools lib/api.js), to refresh its own login.
const CLI_CLIENT_ID = '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com'
const CLI_CLIENT_SECRET = 'j9iVZfS8kkCEFUPaAeJV0sAi'

const repository = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const args = new Set(process.argv.slice(2))
const publish = args.has('--publish')
const legacy = args.has('--legacy')

async function accessToken() {
  const file = path.join(homedir(), '.config/configstore/firebase-tools.json')
  let config
  try {
    config = JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    throw new Error('No Firebase CLI login on this computer: run `firebase login` first.')
  }
  const tokens = config.tokens ?? {}
  if (tokens.access_token && tokens.expires_at > Date.now() + 60_000) return tokens.access_token
  if (!tokens.refresh_token)
    throw new Error('The Firebase CLI login expired: run `firebase login`.')
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: tokens.refresh_token,
      client_id: CLI_CLIENT_ID,
      client_secret: CLI_CLIENT_SECRET,
    }),
  })
  if (!response.ok) throw new Error('The Firebase CLI login expired: run `firebase login`.')
  const fresh = await response.json()
  config.tokens = { ...tokens, ...fresh, expires_at: Date.now() + fresh.expires_in * 1000 }
  writeFileSync(file, JSON.stringify(config, null, 2))
  return fresh.access_token
}

async function call(token, url, init = {}) {
  const response = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  })
  if (!response.ok)
    throw new Error(`${init.method ?? 'GET'} ${url}: ${response.status} ${await response.text()}`)
  return response.json()
}

async function remoteNews(token) {
  const documents = new Map()
  let pageToken = ''
  do {
    const page = await call(
      token,
      `${BASE}/news?pageSize=300${pageToken ? `&pageToken=${pageToken}` : ''}`
    )
    for (const document of page.documents ?? [])
      documents.set(document.name.split('/').pop(), decodeFirestore({ mapValue: document }))
    pageToken = page.nextPageToken ?? ''
  } while (pageToken)
  return documents
}

const write = (token, collection, id, data) =>
  call(token, `${BASE}/${collection}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ fields: encodeFirestore(data).mapValue.fields }),
  })

const label = entry =>
  `${new Date(entry.publishedAt).toISOString().slice(0, 10)}  ${entry.kind.padEnd(7)}  ${entry.id}`

async function main() {
  const covers = readBundledCovers(
    path.join(repository, 'apps/expo/src/features/news/newsCovers.ts')
  )
  const entries = readChangelog(path.join(repository, 'changelog'), { covers })
  console.log(`${entries.length} entries read in changelog/.`)
  const token = await accessToken()
  const remote = await remoteNews(token)

  const documents = entries.map(({ legacyId: _legacyId, ...document }) => document)
  // `updatedAt` only tells the app what to download again: it is not part of the content.
  const published = id => {
    const { updatedAt: _updatedAt, ...document } = remote.get(id)
    return document
  }
  const added = documents.filter(document => !remote.has(document.id))
  const changed = documents.filter(
    document => remote.has(document.id) && !sameDocument(published(document.id), document)
  )
  const gone = [...remote.keys()].filter(id => !documents.some(document => document.id === id))
  // Entries imported from the old collection are there already.
  const mirrored = legacy
    ? entries.filter(entry => entry.kind === 'message' && !entry.legacyId && !remote.has(entry.id))
    : []

  for (const document of added) console.log(`+ ${label(document)}`)
  for (const document of changed) console.log(`~ ${label(document)}`)
  for (const id of gone)
    console.log(`? ${id} is published but no longer in changelog/ (left as is)`)
  for (const entry of mirrored) console.log(`  also in the old changelog: ${entry.id}`)
  if (!added.length && !changed.length) console.log('Nothing to publish.')

  if (!publish) {
    if (added.length || changed.length) console.log('\nDry run. Add --publish to write.')
    return
  }
  // One millisecond apart, so the app can page through them by `updatedAt` alone.
  const start = Date.now()
  for (const [index, document] of [...added, ...changed].entries())
    await write(token, 'news', document.id, { ...document, updatedAt: start + index })
  for (const entry of mirrored)
    await write(token, 'changelog', String(entry.publishedAt), legacyDocument(entry))
  console.log(`\nPublished ${added.length + changed.length} entries.`)
}

main().catch(error => {
  console.error(error.message)
  process.exit(1)
})
