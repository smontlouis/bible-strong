---
name: bible-strong-illustrations
description: Create or adapt any Bible Strong illustration in one of its two house styles - Flat (bible-strong-univers-v1, flat colours, cut out on a transparent background or framed with a pale simplified setting; entry cards of the home and Strobi's experiences, feature explanations, onboarding, new tab, empty states) or Painted (bible-strong-peinture-v1, Arcane-like painted frames with a painted setting; meditation and verse-of-the-day backgrounds, Timeline, portraits, places, Atlas). Picks the style from the use. Not for interface mockups, logos, or UI icons.
---

# Bible Strong Illustrations

Produce an image in one of Bible Strong's two illustration styles. This skill gives the art direction; the `codex-imagegen` skill gives the generation commands (always `codex-imagegen`, never a paid API).

This skill belongs to the Bible Strong repository. Resolve paths from the skill directory: the repository root is three levels above. If a reference is missing, search the repository for it and say what is unavailable before claiming to reproduce the style.

## 1. Pick the Style

The rule lives in [`docs/charte-graphique.md`](../../../docs/charte-graphique.md) and [`painted-scenes.md#which-style-where`](../../../docs/design/painted-scenes.md#which-style-where).

| Style | Identifier | For | Guide |
| --- | --- | --- | --- |
| **Flat** | `bible-strong-univers-v1` | Entry cards a reader taps (home « Avec Strobi » and « Explorer », Strobi's experiences), feature explanations, onboarding, new tab, empty states | [`docs/design/illustrations.md`](../../../docs/design/illustrations.md) |
| **Painted** | `bible-strong-peinture-v1` | Complete pictures with a painted setting: meditation and verse-of-the-day backgrounds, Timeline paintings, portraits, places, Atlas cards | [`docs/design/painted-scenes.md`](../../../docs/design/painted-scenes.md) |

A row or grid of cards never mixes the two; a painted backdrop may share a screen with flat cards. When the use is unclear, ask which one, in one line.

## 2a. Flat

Read [`illustrations.md`](../../../docs/design/illustrations.md): invariants, colour worlds, gallery, master prompt, and the **Framed Variant** section. Two variants:

- **Cut out** (default for a feature explanation): transparent background, one subject, one object, one gesture. Ask for a chroma-key background and remove it as `codex-imagegen` describes; check the edges on light and dark grounds.
- **Framed with a setting** (default for a card): a full square frame whose background is a simplified flat setting, the place of the scene (garden, rainy street, café terrace, blanket tent) in a few large shapes, **paler than the characters**: lighter, softer tints of the card's dominant colour plus at most one muted tone. One dominant colour per card, never repeated in a row.

Always:

- Large rounded flat masses, monochromatic characters (skin and clothes in one colour family), simple warm faces, fine midnight-blue lines only for faces, hands, folds and books, no systematic outer outline.
- Flat fills only: no gradient, glow, realistic light, shadow, texture or 3D.
- **Strobi** drawn flat: a perfectly round periwinkle disc (`#5b7fe5`), a slightly lighter crescent, two dark eyes carrying the mood, no glow, limbs or mouth, never holding anything. It is the only periwinkle element, so the dominant colour is never periwinkle or royal blue when Strobi appears.
- References: a gallery image from `apps/site/public/images/landing/` (cut out) or a framed home card from `apps/expo/src/assets/images/strobi-experiences/` (framed) as style reference; `design/store/assets/strobi.png` when Strobi appears; an existing picture as scene reference when one is being translated. Name each reference's role in the prompt.
- The framed prompts actually used are in `apps/expo/src/assets/images/strobi-experiences/prompts.md` and `apps/expo/src/assets/images/home/explore/prompts.md`: start from them.

## 2b. Painted

Follow [`painted-scenes.md`](../../../docs/design/painted-scenes.md) word for word: the reference grid `~/Projects/bible-strong/portraits/decors/reference-grid.png` always first (if missing, stop and say so), the prompt template with its three slots, one person / one action / one feeling, a varied light per image, Strobi as a painted sphere, the biblical rules of the Timeline (God never a figure). Further references: validated portraits for known biblical people (`~/Projects/bible-strong/portraits/`), the Timeline's `paint.py` in `~/Projects/bible-strong/portraits/timeline/work/`. Masters stay square at 1254 px; the setting is painted, never cut out.

## 3. Generate, Check, Deliver

1. Write each prompt to a file, run `codex-imagegen edit` with `--n 2` (about 40 s an image; run several in parallel), keep the better one.
2. Look at every result full size and at card size (about 160 px): subject and action, faces and hands, Strobi unchanged, dominant colour, the setting paler than the characters (framed), clean edges (cut out), no invented text or logo.
3. Keep raw outputs, prompt files and the selection in `output/imagegen/<subject>-<date>/` (ignored by git). When an image goes into the app, put its exact prompt in the asset folder's `prompts.md` and describe it in its `README.md`.
4. Show the user the images themselves (a contact sheet), with the variant you prefer and why.

Creating an image does not mean replacing an asset, changing the interface or publishing. Integrate only when asked; replacing a shipped image waits for the owner's go. Keep the replaced originals outside the app.

## Invocation Examples

- « Avec $bible-strong-illustrations, une carte flat avec décor pour l'expérience Prier avec un passage. »
- « Use $bible-strong-illustrations for a cut-out flat scene of note-taking, transparent background. »
- « Avec $bible-strong-illustrations, un fond peint pour la méditation du jour sur Psaume 23. »
