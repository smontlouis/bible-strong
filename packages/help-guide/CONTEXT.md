# Help guide

What Bible Strong can do, told one function at a time, in the seven languages of the app.

## Language

- **Card**: one function: a title, a sentence, up to four steps, sometimes a tip. A card opens on the
  phone in one glance; a function that needs more is two cards.
- **Family**: the cards of one part of the app (reading, searching, Strobi…), in the order of the guide.
- **Facts**: what does not change with the language: the picture or film of a card, where it works
  (`places`), what it needs (`needs`: an account, Premium), the cards beside it. They live in
  `src/guide.ts`; the words live in `content/<language>.md`.
- **Picture, film**: a still or a short film of the app, on the media host, in French and in English.
  The other languages show the English ones.
- **Drawing**: a gesture the app draws itself; the card has no picture then.

## Rules

- French is written first. The names of buttons are those of the app in each language, in bold.
- `node scripts/generate.mjs` turns `content/` into `src/generated/`; never edit the latter. It fails
  on a label the app does not have; the tests check that every language has every card.
- The package knows nothing of the app's routes, icons or colours: they are in
  `apps/expo/src/features/help-guide/helpGuideApp.ts`.
- When a function of the app changes, its card changes in the same pull request.
