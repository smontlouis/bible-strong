/** Lets the web applications of `origins` (separated by commas) read what a service answers. */
export const answerWithCors = async (
  request: Request,
  origins: string,
  answer: () => Promise<Response>
) => {
  const origin = request.headers.get('origin') ?? ''
  const cors: Record<string, string> = { vary: 'origin' }
  if (origins.split(',').includes(origin)) {
    cors['access-control-allow-origin'] = origin
    cors['access-control-allow-headers'] = 'authorization, x-firebase-appcheck'
    cors['access-control-max-age'] = '86400'
  }
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  const response = await answer()
  for (const [name, value] of Object.entries(cors)) response.headers.set(name, value)
  return response
}
