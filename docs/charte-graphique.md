# Bible Strong Brand Guidelines

These guidelines document the visual identity shared by the Bible Strong public site and application. This document formalizes existing illustrations. Colours, typography, the logo and components of the public site, the videos and the share cards are specified in the [design system](../design-system/README.md).

The mascot, Strobi, has his own page: [Strobi](design/strobi.md) (reference file, animation by target, rules). The brand's sound is the [musical theme](design/musical-theme.md).

## Illustration Styles

| Style                                                                | Reusable identifier       | Usage                                                      | Reference                                              |
| -------------------------------------------------------------------- | ------------------------- | ---------------------------------------------------------- | ------------------------------------------------------ |
| **Bible Strong Illustrated Worlds** (Univers illustrés Bible Strong) | `bible-strong-univers-v1` | Entry cards (home, Strobi's experiences), feature introductions, onboarding, and educational support; cut out or framed with a pale flat setting | [Rules, gallery, and prompts](design/illustrations.md) |
| **Bible Strong Painted Scenes** (Scènes peintes Bible Strong) | `bible-strong-peinture-v1` | Complete pictures with a painted setting: meditation and verse-of-the-day backgrounds, portraits, places, Atlas, Timeline | [Rules and recipe](design/painted-scenes.md) |

**Which style where.** The flat style draws the entry cards a reader taps (the home's « Avec Strobi » and « Explorer », Strobi's experiences) and explains a feature of the app at work; the painted style makes the complete pictures a reader looks at as pictures (meditation and verse-of-the-day backgrounds, Timeline, portraits, places, Atlas). A row or grid of cards never mixes the two; a painted backdrop may stand on the same screen as flat cards. The full rule is in [Painted Scenes](design/painted-scenes.md#which-style-where).

The Illustrated Worlds style depicts people reading, comparing, connecting, or exploring Scripture. Large colored shapes, monochromatic characters, and fine detail lines make each gesture readable. The tone is warm, human, and thoughtful.

To request an illustration:

> Create an illustration in the `bible-strong-univers-v1` style defined in `docs/design/illustrations.md`. Subject: [action]. Color world: [world]. Format and placement: [usage]. Use the visual references listed in the guide.

The style identifier is a documentation shortcut: provide the guide and reference images to the generator. It is not a trained model or a preset automatically loaded by an image tool.

The repository skill [`bible-strong-illustrations`](../.claude/skills/bible-strong-illustrations/SKILL.md) picks the style for the use, reads its guide, selects references, and generates through the `codex-imagegen` skill. Example:

> Use $bible-strong-illustrations to create a square illustration of someone taking notes, on a transparent background.

## Relationship to the Interface

Illustration colors support the narrative. They do not replace interface tokens and should not be copied arbitrarily into buttons, text, or interactive states.

- Expo application: palettes in [`apps/expo/src/themes/`](../apps/expo/src/themes/), following [ADR-0040](adr/0040-use-uniwind-for-expo-styles.md).
- Public site: styles and variables in [`apps/site/src/styles.css`](../apps/site/src/styles.css), whose values are referenced in [`design-system/project/tokens.json`](../design-system/project/tokens.json).
- Reference illustrations: existing files in [`apps/site/public/images/landing/`](../apps/site/public/images/landing/).

Illustrations accompany the content. Labels, quotations, and controls remain interface text to preserve readability, translation, and accessibility.

## Maintaining the Guidelines

Write these guidelines, style guides, skill instructions, and generation examples in English, consistent with the repository's technical documentation. Keep brand names, tool names, identifiers, paths, and configuration keys unchanged. User-facing text inside an illustration follows the requested language; documentation language does not determine product language.

A new scene can retain `bible-strong-univers-v1` as long as it respects the style invariants. Deliberate changes to silhouettes, line treatment, or the overall palette should be documented as a style evolution with comparative examples. An image filename's version number does not identify a version of these guidelines.
