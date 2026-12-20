# Bible Strong BCV parser snapshot

This package is the runtime subset of `~/Projects/new-bcv-parser` used by Bible Strong.
It contains the shared ESM parser and the French, English, Spanish, Portuguese, German, Italian
and Dutch language definitions.

The snapshot was copied from upstream commit `4eb78e1d56ba94e76a5c4524a8bef0788674dbe3`
with the local strict book matching and book-regexp prefilter changes applied. Update this
directory from the generated `esm/` output whenever those parser sources change.

The French language snapshot also accepts the legacy `1Ro`, `2Ro`, `Esr`, `Can`, `Ézé`,
and `Osé` abbreviations used by Bible Strong's published entity descriptions.

The Spanish, Portuguese, German, Italian and Dutch definitions (`esm/lang/{es,pt,de,it,nl}.*`)
are copied unchanged from the `bible-passage-reference-parser@3.2.0` npm package. They have no
`starts` prefilter, which the parser treats as optional: their books are always tried.

Consumers use `@bible-strong/bible-reference-parser/reference-parser`. The `esm/`
tree is the internal generated snapshot and is not an application-level interface.
