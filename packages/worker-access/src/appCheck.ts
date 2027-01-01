import { createRemoteJWKSet, jwtVerify } from 'jose'

const keys = createRemoteJWKSet(new URL('https://firebaseappcheck.googleapis.com/v1/jwks'), {
  cacheMaxAge: 6 * 60 * 60 * 1000,
  timeoutDuration: 3000,
})

/** `yarn dev` has no application nor account to vouch for. Never in production. */
export const isLocal = (apps: string) => apps === '*'

/** Whether a request comes from the application, as the Resource API checks it (ADR-0065). */
export const comesFromTheApp = async (request: Request, project: string, apps: string) => {
  if (isLocal(apps)) return true
  const token = request.headers.get('X-Firebase-AppCheck')
  if (!token) return false
  try {
    const { payload } = await jwtVerify(token, keys, {
      algorithms: ['RS256'],
      issuer: `https://firebaseappcheck.googleapis.com/${project}`,
      audience: `projects/${project}`,
      requiredClaims: ['exp', 'sub'],
    })
    return apps.split(',').includes(String(payload.sub))
  } catch {
    return false
  }
}
