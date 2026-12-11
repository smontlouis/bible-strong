# Changelog

What the app shows on its « Nouveautés » page, written in Markdown, one file per entry. `yarn changelog:publish` sends it to the Firestore `news` collection, which the app reads at each start: publishing needs no build and no update.

## Two kinds

- **`updates/`**: what changed in a version, bugs fixed, small design changes. Never shown on its own: a green dot on « … » leads to the page.
- **`messages/`**: what every reader should see. The latest message not yet seen appears once, as a small card above the tab bar (in the sidebar on a wide screen); a tap opens it whole. Older messages wait on the page.

## A file

`updates/28.3.17.md`, named after the version:

```md
---
version: 28.3.17
date: 2026-12-11
---
### Nouveautés
- Créez votre propre plan de lecture.

### Corrections
- Sur le web, l'introduction d'un chapitre a de nouveau son titre.
```

In an update, each `###` heading is a category and shows as a colored tag; an update can hold several. The color comes from the heading's name: `Nouveautés` / `New` green, `Améliorations` / `Improvements` amber, `Corrections` / `Fixes` red. Any other heading gets a grey tag. Text before the first heading shows without a tag.

House style, followed by every entry since 2019: an update is short bullet lists under these headings, plus `À savoir` / `Good to know` for a note to readers (grey tag). Name it by its `version` when it has one, else by a short `title` in sentence case. No greeting, no signature, no emoji; thanks fit in one line of the item they concern. Messages stay prose, in Stéphane's voice. Every entry has its `.en.md`.

`messages/2026-12-11-mon-plan-de-lecture.md`, named after its date and subject:

```md
---
date: 2026-12-11
title: Créez votre propre plan de lecture
cover: lecture
cta: Créer mon plan
ctaLink: /plan-create
minVersion: 28.3.17
---
Bonjour à tous !

Vous pouvez maintenant **construire votre propre plan de lecture**. Ta parole est une lampe à mes pieds (Psaume 119.105).
```

The English text sits beside it, in the same name ending in `.en.md`, with its own `title` and `cta` and nothing else in its header. Without it, English readers get the French text.

| Header | |
| --- | --- |
| `date` | Required. A day (published that morning, 08:00 UTC) or a full ISO time. Orders the page. |
| `title` | Required for a message. An update without one is titled by its version. |
| `version` | An update's version, `x.y.z`. |
| `cover` | A message's illustration, shown from its top: the name of one bundled with the app (`lecture`, `timeline`, `encouragement`…, listed in `apps/expo/src/features/news/newsCovers.ts`), or an `https://` address. A name added to that list reaches readers with the next update. |
| `cta`, `ctaLink` | A button under a message: its label, and an app path (`/plans`) or an `https://` address. |
| `minVersion` | Hidden from app versions below this one, for a message about a feature they lack. |
| `draft` | `true` keeps the file out of the publication. |
| `legacyId` | The entry's id in the old `changelog` collection (imported history). |

Bible references in the text (« Psaume 119.105 », « Jean 3:16 ») open the passage. Headings, lists, bold, quotes and links render in the app's style.

## Publishing

```bash
yarn changelog:publish                      # what would change
yarn changelog:publish --publish            # write it
yarn changelog:publish --publish --legacy   # also copy new messages to the old collection
```

It uses the Firebase CLI's login on this computer (`firebase login`). Nothing is deleted: a file removed here stays published until it is removed from the console. `--legacy` lets the app versions before the page (which read `changelog`) see a message too, as plain text in their old sheet.

When a version is released (`yarn release:version`), its `updates/<version>.md` is written from the commits since the previous one, then published once the update is out.

Checks: `node --test apps/expo/scripts/__tests__/changelog.test.mjs`.
