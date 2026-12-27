# Interface translations

The app interface (`apps/expo/i18n/locales`) is written in French, then English. Spanish, Portuguese
(Brazilian, « você »), German, Italian and Dutch were machine-translated from English, with the French
text as reference, in December 2026 (issue #664). They use informal address everywhere (tú, você, du,
tu, je), and each language's classic Bible for book names (Reina-Valera, Almeida, Luther, Riveduta,
Statenvertaling).

## Adding or changing a string

1. Add the key in `fr` and `en` as usual.
2. Add its translation in `es`, `pt`, `de`, `it` and `nl`, keeping every placeholder (`{{count}}`,
   `$t(...)`, `<1>…</1>`, `%{...}`, `[start]`) and the same line breaks. A `_plural` key is the
   plural of the key without the suffix (i18next 19 uses `key` / `key_plural` in every one of these
   languages).
3. `yarn workspace @bible-strong/expo test i18n` checks that no language misses a key or a placeholder.

Keys ending in `_one`, `_many` or `_other` are leftovers of an extraction: empty in French and English,
they stay empty in every language (i18next 19 never reads them).

## Terms

Each language keeps the same word for the same product term. The choices made in 2026-12:

| English | es | pt | de | it | nl |
| --- | --- | --- | --- | --- | --- |
| highlight | resaltado | destaque | Markierung | evidenziazione | markering |
| note | nota | nota | Notiz | nota | notitie |
| tag | etiqueta | etiqueta | Tag | etichetta | label |
| tab | pestaña | aba | Tab | scheda | tabblad |
| meditation | meditación | meditação | Andacht | meditazione | meditatie |
| timeline | línea de tiempo | linha do tempo | Zeitleiste | linea del tempo | tijdlijn |
| Bible version | versión | versão | Übersetzung | versione | vertaling |

## Review

These translations were not reviewed by native speakers yet. Most visible first: onboarding, home,
reader, version selector, settings. The onboarding « Abel » scenes quote each language's classic
Bible instead of the KJV; their word counts (73, 61, 11) are still the KJV ones.
