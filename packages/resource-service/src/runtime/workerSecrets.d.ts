// Secrets of the Worker, set with `wrangler secret put`: `wrangler types` reads only the
// configuration, which never holds them.
interface Env {
  /** The outside sites allowed on `/v1/embed/`, as a JSON array (ADR-0130). Absent: none. */
  EMBED_API_KEYS?: string
}
