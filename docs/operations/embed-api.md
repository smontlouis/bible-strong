# Passages for outside sites (embed API)

The route and its keys are decided in ADR-0130.

## Give a site a key

```bash
cd packages/resource-service
yarn embed:key ainsi-parle-l-eternel
# --origins https://site.example to allow only that site's pages
# --versions LSG,KJV to allow only those Bibles
```

The command prints the key, shown once, and the entry to add to the `EMBED_API_KEYS` secret.
The secret holds the whole JSON array: add the new entry to the entries already there, then

```bash
yarn wrangler secret put EMBED_API_KEYS --config wrangler.jsonc
```

A new secret takes effect at once, without a deployment. To revoke a key, put the array again
without its entry. The Worker logs each request with its `client`
(`message: "embed request"`).

## What to send the site

```
GET https://api.bible-strong.app/v1/embed/passage?ref=Jean%203:16&version=LSG
x-api-key: bs_…
```

| Parameter  | Required | Value                                                                    |
| ---------- | -------- | ------------------------------------------------------------------------ |
| `ref`      | yes      | `Jean 3:16`, `Jn 3.16-18`, `Psaume 23`, `John 3:16`: one passage of one chapter |
| `version`  | yes      | `LSG`, `NIV`, `KJV`… (any case)                                          |
| `language` | no       | `fr` (default) or `en`: the language of `reference.label`                |

A page that cannot send a header may add `&key=bs_…` instead.

```json
{
  "reference": {
    "label": "John 3:16",
    "osis": "John.3.16",
    "book": 43,
    "chapter": 3,
    "startVerse": 16,
    "endVerse": 16
  },
  "version": { "id": "NIV", "revision": "…", "attribution": "© NIV 1973, 1978, 1984, 2011 Biblica" },
  "text": "For God so loved the world…",
  "verses": [{ "number": 16, "text": "For God so loved the world…" }],
  "url": "https://bible-strong.app/bible/niv/john/3/16"
}
```

`url` opens the passage in the application when it is installed, on the site otherwise. Show
`version.attribution` next to the text. Errors: 400 (unreadable reference, several passages or
chapters), 401 (no key or an unknown key), 403 (a page or a Bible the key does not allow), 404
(unknown Bible or passage), 429 (too many requests from one address: retry after
`retry-after` seconds).
