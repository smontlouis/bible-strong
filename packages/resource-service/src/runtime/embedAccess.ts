// The API keys of outside sites that read passages through `/v1/embed/` (ADR-0130). Every
// isolate loads this module before its first request: keep it free of Effect.
import { resourceRequestIdFrom } from '../http/requestId'

export const EMBED_PATH_PREFIX = '/v1/embed/'
export const EMBED_API_KEY_HEADER = 'x-api-key'
/** A page that cannot send a header (a link, an image) may give its key in the query. */
export const EMBED_API_KEY_QUERY_PARAMETER = 'key'

/**
 * One outside site, as the `EMBED_API_KEYS` secret of the Worker lists it: the SHA-256 of its
 * key, never the key itself, the pages that may read with it and the Bibles it may read.
 * `*`, the default of both lists, allows any.
 */
export type EmbedClient = {
  client: string
  keySha256: string
  origins: readonly string[]
  versions: readonly string[]
}

export const isEmbedRequest = (request: Request): boolean =>
  new URL(request.url).pathname.startsWith(EMBED_PATH_PREFIX)

const stringList = (value: unknown): string[] | undefined =>
  Array.isArray(value) && value.every(item => typeof item === 'string') ? value : undefined

/**
 * Reads the secret: a JSON array of clients. An entry it cannot read is left out, and a
 * secret it cannot read lets no key in; `reportInvalid` says so without naming a key.
 */
export const parseEmbedClients = (
  value: string | undefined,
  reportInvalid: (reason: string) => void = () => undefined
): EmbedClient[] => {
  if (!value) return []
  let entries: unknown
  try {
    entries = JSON.parse(value)
  } catch {
    reportInvalid('EMBED_API_KEYS is not JSON')
    return []
  }
  if (!Array.isArray(entries)) {
    reportInvalid('EMBED_API_KEYS is not a JSON array')
    return []
  }
  return entries.flatMap((entry, index) => {
    const record = (entry ?? {}) as Record<string, unknown>
    const origins = record.origins === undefined ? ['*'] : stringList(record.origins)
    const versions = record.versions === undefined ? ['*'] : stringList(record.versions)
    if (
      typeof record.client !== 'string' ||
      !record.client ||
      typeof record.keySha256 !== 'string' ||
      !/^[a-f0-9]{64}$/u.test(record.keySha256) ||
      !origins ||
      !versions
    ) {
      reportInvalid(`EMBED_API_KEYS entry ${index} is invalid`)
      return []
    }
    return [
      {
        client: record.client,
        keySha256: record.keySha256,
        origins: origins.map(origin => origin.trim().replace(/\/$/u, '')),
        versions: versions.map(version => version.toUpperCase().replaceAll('-', '_')),
      },
    ]
  })
}

export const sha256Hex = async (value: string): Promise<string> => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

export const embedApiKeyFrom = (request: Request): string | undefined =>
  request.headers.get(EMBED_API_KEY_HEADER)?.trim() ||
  new URL(request.url).searchParams.get(EMBED_API_KEY_QUERY_PARAMETER)?.trim() ||
  undefined

type EmbedRefusal = 'API_KEY_MISSING' | 'API_KEY_INVALID' | 'API_KEY_FORBIDDEN'

const DETAILS: Record<EmbedRefusal, string> = {
  API_KEY_MISSING: `Send your API key in the ${EMBED_API_KEY_HEADER} header.`,
  API_KEY_INVALID: 'This API key is not known.',
  API_KEY_FORBIDDEN: 'This API key may not read this Bible from this page.',
}

const refusal = (request: Request, code: EmbedRefusal): Response => {
  const status = code === 'API_KEY_FORBIDDEN' ? 403 : 401
  const requestId = resourceRequestIdFrom(request.headers.get('x-request-id') ?? undefined)
  return Response.json(
    {
      type: 'https://bible-strong.app/problems/embed-api-key',
      title: 'Embed request refused',
      detail: DETAILS[code],
      requestId,
      status,
      code,
    },
    {
      status,
      headers: { 'cache-control': 'private, no-store', 'x-request-id': requestId },
    }
  )
}

const allows = (list: readonly string[], value: string) =>
  list.includes('*') || list.includes(value)

/**
 * The client whose key a request carries, or the answer that refuses it: 401 without a
 * known key, 403 for a page or a Bible its entry does not allow. A request sent by a page
 * names its origin; one sent by a server names none and is judged on its Bible alone.
 */
export const authorizeEmbedRequest = async (
  request: Request,
  clients: readonly EmbedClient[]
): Promise<EmbedClient | Response> => {
  const key = embedApiKeyFrom(request)
  if (!key) return refusal(request, 'API_KEY_MISSING')
  const keySha256 = await sha256Hex(key)
  const client = clients.find(candidate => candidate.keySha256 === keySha256)
  if (!client) return refusal(request, 'API_KEY_INVALID')
  const origin = request.headers.get('origin')?.replace(/\/$/u, '')
  const version = new URL(request.url).searchParams.get('version')
  if (
    (origin && !allows(client.origins, origin)) ||
    (version && !allows(client.versions, version.toUpperCase().replaceAll('-', '_')))
  ) {
    return refusal(request, 'API_KEY_FORBIDDEN')
  }
  return client
}
