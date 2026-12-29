# ADR-0014: Pair Original-Language Text With Localized Interlinear Indexes

## Status

Superseded by the legacy-resource removal decision added to ADR-0013. The BHG and localized-index
architecture below remains current, but INT and INT_EN are now migrated and removed rather than
retained as runtime fallbacks. ADR-0028 additionally supersedes locale and cross-index substitution
after a requested resource load fails. ADR-0030 supersedes the parallel-display clause that limited
advanced BHG presentation to the primary Bible column.

## Context

The historical `INT` and `INT_EN` resources expose two language-specific interlinear Bibles even
though both are presentations of the same TAHOT/TAGNT source text. Requiring either large
interlinear database also prevents users from installing the Hebrew, Aramaic and Greek text as a
normal readable Bible.

Interlinear token offsets and lexical data are valid only for one exact source-text revision.
Glosses are localized, while token boundaries, morphology, transliteration and lexical identities
belong to the shared source publication.

## Decision

Expose one selectable original-language Bible named `BHG — Bible hébraïque et grecque`. Its
canonical JSON archive contains only the readable TAHOT/TAGNT verse text and is imported into the
shared Bible database like any other Bible.

Publish optional French and English SQLite sidecars as localized interlinear indexes. Each sidecar
contains token and segment offsets, localized glosses, transliteration, morphology and Strong
identity variants, but no duplicate verse text. Interlinear mode overlays the selected localized
index on the canonical BHG text only when its schema, dataset identity, text revision and text hash
match. Downloads verify archive and content hashes and activate sidecars atomically.

Downloading an index also downloads BHG when its canonical text is absent or incompatible.
Removing BHG explicitly removes both localized indexes; removing one index never removes BHG or
the other locale. A failed or missing index leaves BHG fully readable in simple mode.

The release migration maps persisted `INT` and `INT_EN` references to BHG, preserves the French or
English gloss locale, installs the compatible localized index when the user confirms the migration,
and then deletes the obsolete artifacts. Those historical identifiers and loaders are absent from
the runtime; their mapping exists only in the one-time migration implementation and its tests.

Advanced BHG rendering preserves the canonical source text through published UTF-16 offsets,
including text between indexed tokens. It disables entry into word-annotation mode because its DOM
structure is not a one-to-one text rendering; simple BHG mode keeps the normal annotation contract.
Psalm superscriptions published as verse zero remain addressable but render without a visible zero.
All advanced BHG display states also keep personal Bible data out of the viewer: selected verses,
highlights, word annotations, notes, tags, bookmarks, links and study relations are neither rendered
nor editable. Entering one of these states clears an active verse selection or annotation session
and ignores personal-data actions that were already in flight. Publisher content and editorial
comments remain available because they are not personal Bible data. In parallel reading, ADR-0030
applies this rule column by column.

When the resource modal opens its Lexicon view from BHG, an installed compatible BHG interlinear
index is the contextual first source. It appears explicitly in the source selector and is selected
automatically for BHG, while a manually selected traditional Strong Bible remains an override. This
contextual choice does not change the user's global default Strong Bible. If neither localized BHG
index is compatible, the BHG lexical view is unavailable until the user installs or explicitly
selects a compatible source; it does not substitute a traditional Strong Bible automatically.

Without an installed index, the concordance of a word in BHG comes from the Resource API
(`/v1/interlinear-bibles/BHG/languages/:language/identities/:reference/counts` and `/occurrences`),
as on the web: the same verses and the same cursor as the index gives, each with the BHG text its
offsets were computed on and only the tokens that carry the word.

BHG keeps one persisted display preference with four states: original text, detailed interlinear,
original text with Strong identities, or continuous Latin transliteration. The legacy `visible`
state remains readable and maps to detailed interlinear mode. Strong and transliteration are
language-neutral and may use either compatible installed index. In parallel display, BHG keeps its
active mode when it is the primary Bible; that mode is not applied to the additional Bible columns.

Gloss language is a separate persisted preference. Automatic follows the application language and
selects that locale before loading. Neither Automatic nor an explicit French or English choice
switches locale after a missing or failed index request; the selector offers the requested index for
download. A completed interlinear-index download invalidates currently displayed Bible data so the
requested mode or newly available gloss language appears without navigating away.

## Consequences

Users can download one compact original-language Bible and opt into only the interlinear language
they need. French and English indexes remain independently replaceable, and their text compatibility
is explicit rather than inferred from filenames.

The app must maintain a second sidecar lifecycle alongside Strong sidecars. Any canonical
source-text change requires new text-revision metadata and regenerated localized indexes. No legacy
interlinear loader remains after the migration release.
