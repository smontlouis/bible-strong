# Conventions

## General

- Use TypeScript and keep strict-mode compatibility.
- Prefer existing feature organization under `src/features/`.
- Prefer path aliases (`~features`, `~common`, `~helpers`, etc.) over deep relative imports.
- Keep changes scoped. Avoid opportunistic refactors in shared files like `BibleViewer`, `user.ts`, and `tabs.ts`.
- Use ASCII in new docs/code unless the surrounding file already uses French or another non-ASCII vocabulary.

## React And React Compiler

React Compiler is enabled.

Do not add these by default:

- `useMemo`
- `useCallback`
- `memo()`

Write idiomatic React first. Add manual memoization only if there is a concrete local reason and it does not fight the compiler.

## State

Use Redux for:

- durable user-owned Bible data
- Firestore-synced data
- global persistent settings
- reading plan state

Use Jotai for:

- tab and tab-group workspace state
- local UI state shared across components
- global modal atoms
- persisted UI preferences not owned by Firestore

Use component state for truly local ephemeral state.

## Styling

- Prefer existing shared UI primitives in `~common/ui`, especially `Box`, `HStack`, and `VStack`.
- Use Uniwind `className` for static layout and typography, and `style` for calculated values. Do not introduce Emotion or new `styled` wrappers.
- Keep theme palettes in `apps/expo/src/themes/`; `themes:generate` derives Uniwind CSS from them. Read JavaScript values with `useTheme` from `~themes/ThemeProvider`. The Bible DOM keeps receiving the same palette through its settings bridge (ADR-0040).
- Run `yarn agents:styles:check` before finishing UI changes. The check rejects new `styled` usage while allowing the brownfield baseline to be migrated progressively.
- Follow the theme system in `src/themes/`; do not hard-code new palettes unless the feature already does.
- For Reanimated 4 state-driven transitions, prefer CSS transition properties when appropriate.
- For SharedValues, use `.get()` and `.set()` rather than `.value`.

## Bible Feature

- Treat `BibleViewer.tsx`, `BibleDOM/`, and `useAnnotationMode.ts` as high-blast-radius code.
- Preserve the difference between verse-level highlights and word-level annotations.
- When changing Bible DOM rendering, verify selection, highlighting, notes/tags/link indicators, scrolling, and theme behavior.
- When changing bottom sheets in Bible view, smoke on a simulator because gestures and dynamic sizing are easy to break.

## Data And Sync

- Do not change persisted key formats casually.
- Do not rewrite `user.bible` entity shapes without a migration plan.
- Changes to Firestore sync, imports, exports, backups, and migrations require explicit validation notes.
- Prefer structured parsing/APIs over string manipulation for data transformations.

## i18n

- User-facing strings should go through `react-i18next`.
- The interface exists in French, English, Spanish, Portuguese (Brazilian), German, Italian and Dutch:
  `apps/expo/i18n/locales/<lang>/translation.json` and `translation_book.json`. French is the original
  (keys are often the French text); a missing key falls back to English.
- A new key goes into all seven files, by hand (`yarn i18n` reorders whole files). `i18n/__tests__/locales-test.ts`
  fails when a language lacks a French or English key or loses a placeholder (`{{count}}`, `<1>`…).
  See [i18n-translations.md](i18n-translations.md) for how the other languages are translated.
- Study resources (lexicons, dictionaries, commentaries, Nave, timeline) exist in French and English only:
  code that picks a resource language from the interface language goes through
  `getResourceLanguageForAppLanguage` / `useAppResourceLanguage` / `getAppResourceLanguage` (French
  for French, English otherwise), never `getLanguage()` directly.
- In French UI copy, use "étiquette(s)" rather than "tag(s)". Keep `tag` for code identifiers and technical docs.

## Menus

Use a stable order for contextual menu actions:

1. Primary local actions: view, details, open, edit content.
2. Organization actions: labels, relations, bookmarks.
3. Share/export actions: share, copy.
4. Open in a new tab.
5. Destructive actions: delete, stop, reset.

If a menu only contains navigation actions, keep the most direct in-context action first and "Open in a new tab" after it.

## Tests And Validation

Use risk-based validation:

- Docs-only: `yarn format:check` if docs are in Prettier scope; otherwise review manually.
- TypeScript/shared logic: `yarn typecheck`.
- Redux/helper logic: `yarn test`.
- UI or Bible behavior: simulator smoke with Argent.
- Sensitive flows: include before/after notes and avoid production environments.

## Naming

Use domain terms from `CONTEXT.md`:

- Bible version
- verse key
- selected verses
- highlight
- word annotation
- note
- tag
- bookmark
- link
- study
- resource database
- tab group

Avoid introducing synonyms for these concepts in new code or issues.
