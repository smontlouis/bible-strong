import { createRemoteJWKSet, jwtVerify } from 'jose'

const keys = createRemoteJWKSet(
  new URL(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
  ),
  { cacheMaxAge: 6 * 60 * 60 * 1000, timeoutDuration: 3000 }
)

// RevenueCat's identifier of the Bible Strong project, not a secret.
const CUSTOMERS = 'https://api.revenuecat.com/v2/projects/proja6b849f6/customers'
/** How long an account is taken to keep Premium: a story asks for a page every twenty seconds. */
const HELD_LIFE = 10 * 60_000

/** The first story of each series is for everyone (`useKidsListening` of the application). */
export const isFree = (story: string) => story.endsWith('-1')

/** Whether what RevenueCat lists holds Premium, the only entitlement there is (ADR-0110). */
export const holdsPremium = (listed: { items: { expires_at: number | null }[] }, now: number) =>
  listed.items.some(({ expires_at }) => expires_at === null || expires_at > now)

const accountOf = async (request: Request, project: string) => {
  const [, token] = /^Bearer (.+)$/.exec(request.headers.get('Authorization') ?? '') ?? []
  if (!token) return undefined
  try {
    const { payload } = await jwtVerify(token, keys, {
      algorithms: ['RS256'],
      issuer: `https://securetoken.google.com/${project}`,
      audience: project,
      requiredClaims: ['exp', 'sub'],
    })
    return payload.sub
  } catch {
    return undefined
  }
}

const held = new Map<string, number>()

/** Whether a request comes from an account with Premium, asked of RevenueCat (ADR-0110). */
export const hasPremium = async (request: Request, project: string, key: string) => {
  const uid = await accountOf(request, project)
  if (!uid) return false
  if ((held.get(uid) ?? 0) > Date.now()) return true
  const response = await fetch(`${CUSTOMERS}/${encodeURIComponent(uid)}/active_entitlements`, {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(5000),
  })
  if (response.status === 404) return false
  if (!response.ok) throw new Error(`RevenueCat answered ${response.status}`)
  const premium = holdsPremium(await response.json(), Date.now())
  // Only a yes is kept: somebody who has just subscribed must not wait.
  if (premium) held.set(uid, Date.now() + HELD_LIFE)
  return premium
}
