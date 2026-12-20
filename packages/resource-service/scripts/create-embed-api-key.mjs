// Creates the API key of an outside site that reads passages through `/v1/embed/` (ADR-0130).
//
//   yarn workspace @bible-strong/resource-service embed:key <client> [--origins a,b] [--versions LSG,KJV]
//
// Prints the key, to give to the site once, and the entry to add to the `EMBED_API_KEYS`
// secret of the Worker, which keeps only its SHA-256. Without --origins or --versions the key
// may read every Bible from any page.
import { createHash, randomBytes } from 'node:crypto'
import { parseArgs } from 'node:util'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { origins: { type: 'string' }, versions: { type: 'string' } },
})
const client = positionals[0]
if (!client || !/^[a-z0-9][a-z0-9-]{1,62}$/u.test(client)) {
  console.error('Usage: embed:key <client> [--origins a,b] [--versions LSG,KJV]')
  console.error('The client is a short lowercase name, such as ainsi-parle-l-eternel.')
  process.exit(1)
}
const list = value =>
  value
    ? value
        .split(',')
        .map(item => item.trim())
        .filter(Boolean)
    : ['*']

const key = `bs_${randomBytes(24).toString('base64url')}`
const entry = {
  client,
  keySha256: createHash('sha256').update(key).digest('hex'),
  origins: list(values.origins),
  versions: list(values.versions).map(version =>
    version === '*' ? version : version.toUpperCase().replaceAll('-', '_')
  ),
}

console.log(`API key for ${client} (shown once, give it to the site):\n\n  ${key}\n`)
console.log('Entry to add to the JSON array of the EMBED_API_KEYS secret:\n')
console.log(`  ${JSON.stringify(entry)}\n`)
console.log('Then: wrangler secret put EMBED_API_KEYS --config wrangler.jsonc')
