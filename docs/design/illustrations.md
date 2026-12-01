# Bible Strong Illustrated Worlds

**Identifier: `bible-strong-univers-v1` · Guide version: 1 · September 9, 2026**

The flat illustration chapter of the [Bible Strong Brand Guidelines](../charte-graphique.md). This style explains features of the app at work (public site feature sections, onboarding, new tab, empty states) and, since December 1, 2026, draws the entry cards a reader taps (the home's « Avec Strobi » and « Explorer », Strobi's experiences). It has two variants: **cut out** on a transparent background, and **framed** with a pale simplified flat setting (see [Framed Variant](#framed-variant-with-a-setting)). Complete pictures with a painted setting use the [Painted Scenes](painted-scenes.md) style; a row of cards never mixes the two. Also known as **Univers illustrés Bible Strong**, this guide formalizes the corpus supplied by the team and supports future creations. Examples are existing assets, not images newly generated for this documentation.

## Short Definition

**Flat-color 2D editorial illustration with expressive monochromatic characters, soft silhouettes, and fine detail lines.** A reading or study action, one main object, and a limited palette make each feature recognizable. The background is transparent.

“Without outlines” mainly describes the large silhouettes: their outer edges are usually defined by the fill. The corpus still uses lines around hands, faces, books, and accessories. Request **“no systematic outer outline, with fine internal detail lines”** rather than “no lines at all.”

## Style Invariants

| Dimension        | Rule for new images                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Shapes           | Large rounded masses, soft volumes, simple and slightly organic geometry. Forms remain readable at small sizes.                                                                      |
| Characters       | Adults with stylized but coherent proportions: generous torso, rounded arms, expressive hands. Attentive, curious, or collaborative poses; avoid advertising poses.                  |
| Character colors | Skin and clothing share a color family, often the same flat fill. Colors are symbolic, not realistic skin tones.                                                                     |
| Faces            | A few curves for eyes, nose, and mouth. Glasses are common, not mandatory. Vary ages, hairstyles, silhouettes, and genders without requiring the same character in every scene.      |
| Lines            | Midnight-blue ink or a dark shade derived from the dominant color. Fine, soft, fairly consistent strokes with rounded ends, reserved for details, joints, and necessary separations. |
| Outlines         | No uniform thick outline around the entire silhouette. A book, hand, jaw, or accessory may be outlined for readability.                                                              |
| Books and paper  | Open or closed books, off-white or very pale pages, spaced curved lines suggesting text. Simple bookmarks and highlights.                                                            |
| Surface          | Flat fills dominate. Subtle grain or slight tonal variation can match some references, but should not become conspicuous texture or realistic modeling.                              |
| Depth            | Overlaps, shade changes, and simplified object perspective. No 3D rendering, studio lighting, or realistic cast shadows.                                                             |
| Narrative        | One explicit main action: compare two books, annotate, carry, connect, examine. The gesture explains the function.                                                                   |
| Setting          | Isolated subject, transparent background, few accessories. Useful books, links, and symbols replace detailed scenery.                                                                |
| Secondary motif  | Small loops on clothing may echo the references; they remain optional and discreet.                                                                                                  |

References are not perfectly uniform: `dictionary-universe-v3.webp` uses stronger lines; `commentaries-universe-v2.webp` has more texture and tonal variation. These differences do not justify thickening all lines or texturing every new scene.

## Color Worlds

Use one dominant color, one or two neighboring shades, dark ink, and light paper. A contrasting accent can emphasize the important gesture or connection. The families below are observed in the illustrations; they are not UI tokens or exact hexadecimal values. To match a color precisely, sample the reference file while excluding transparent pixels and antialiased edges.

| World            | Dominant color           | Accents and supporting colors                                         | Reference image                 |
| ---------------- | ------------------------ | --------------------------------------------------------------------- | ------------------------------- |
| Lexicon          | Strong blue              | Yellow for the examined word; very pale blue paper; midnight-blue ink | `lexicon-universe.webp`         |
| Comparison       | Violet                   | Lavender, deep violet, light pages                                    | `comparisons-universe.webp`     |
| Dictionary       | Yellow and orange        | Light pages, very dark ink                                            | `dictionary-universe-v3.webp`   |
| Commentaries     | Deep turquoise           | Teal, pale mint paper                                                 | `commentaries-universe-v2.webp` |
| Biblical themes  | Royal blue               | Periwinkle medallions, light pages, midnight-blue ink                 | `themes-universe-v2.webp`       |
| Bible references | Bright red               | White paper, very dark hair and lines                                 | `references-universe.webp`      |
| Relations        | Coral                    | Blue links, cream paper, midnight-blue ink                            | `relations-universe.webp`       |
| Online library   | Cyan and light turquoise | Blue links, light pages                                               | `online-library.webp`           |
| Offline library  | Orange                   | Yellow bag, strong orange books, light pages                          | `offline-library.webp`          |

For a feature absent from this table, explicitly choose a color family and record it in the brief. Do not present that choice as a mapping already established in the application.

### Brief-specific palette: Valence 1876

The Valence 1876 universe of World (`apps/world/docs/valence-1876/`) is a recorded exception, not a new color world. Everything set in 1877 is sepia: one family of warm browns and ochres, cream paper for light walls and pages, a brown-night ink for lines, with no second hue. Its townsfolk keep the house proportions loosened toward a storybook game: oversized heads, thin limbs, small dot eyes and scratchy nib-pen ink (reference sheet: `art-workbench/experiments/valence-1876/characters/style-sheet-v1.png`, approved concept: `apps/world/docs/valence-1876/concepts/carte-v1.webp`). Only two things leave the sepia, and they carry the message: the visitor's avatar keeps its colour, and the "today" panels open in Bible Strong's own colours with a real capture of the app. Do not reuse this palette for other features.

## Reference Gallery

Thumbnails link directly to repository files. Their alpha channels have been verified; black shown by an image viewer is not an instruction to use a black background.

| Example                                                                                                                                                                    | What to carry forward                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="../../apps/site/public/images/landing/comparisons-universe.webp" width="280" alt="A violet reader compares two open books." />                                   | **Comparison:** the hands, two books, and symmetry communicate the action. A strong reference for simple flat fills.                           |
| <img src="../../apps/site/public/images/landing/commentaries-universe-v2.webp" width="280" alt="Two turquoise readers discuss a book and a notebook." />                   | **Commentaries:** collaboration, reading, and note-taking; nearly monochromatic palette. Texture remains secondary.                            |
| <img src="../../apps/site/public/images/landing/dictionary-universe-v3.webp" width="280" alt="Two yellow and orange characters examine a book with a magnifying glass." /> | **Dictionary, close framing:** one book and a shared gesture dominate. Lines are stronger than the corpus average.                             |
| <img src="../../apps/site/public/images/landing/dictionary-universe.webp" width="280" alt="Two yellow and orange readers hold a book and a raised magnifying glass." />    | **Dictionary, vertical framing:** a variation in pose and negative space. A composition variation is not a new style.                          |
| <img src="../../apps/site/public/images/landing/lexicon-universe.webp" width="280" alt="A blue reader examines a word connected to ancient-language bubbles." />           | **Lexicon:** localized yellow accent, foreground book, and a visual metaphor for studying a word. Verify any added Greek or Hebrew separately. |
| <img src="../../apps/site/public/images/landing/offline-library.webp" width="280" alt="An orange reader packs books into a yellow bag." />                                 | **Offline library:** a carrying metaphor, solid masses, and few accessories.                                                                   |
| <img src="../../apps/site/public/images/landing/online-library.webp" width="280" alt="Two cyan readers consult a book connected to a cloud." />                            | **Online library:** shared reading and a single connection to the cloud.                                                                       |
| <img src="../../apps/site/public/images/landing/references-universe.webp" width="280" alt="A red reader follows a line connecting passages on folded paper." />            | **Bible references:** a simple visual path on paper and a strong red dominant color.                                                           |
| <img src="../../apps/site/public/images/landing/relations-universe.webp" width="280" alt="A coral reader connects a book and cards with blue links." />                    | **Relations:** distinct documents, blue links, and explicit nodes; no embedded labels needed.                                                  |
| <img src="../../apps/site/public/images/landing/themes-universe-v2.webp" width="280" alt="A blue reader gathers thematic medallions above a book." />                      | **Themes, compact framing:** symbolic objects support one subject.                                                                             |
| <img src="../../apps/site/public/images/landing/themes-universe.webp" width="280" alt="A blue reader holds a garland of symbols above an open book." />                    | **Themes, spacious framing:** an extended gesture and negative space. Reduce the gesture span for small placements.                            |

This gallery is the requested style corpus, not an inventory of images currently displayed. For example, the site's worlds section uses `commentaries-universe-v3.webp` at the time of writing, while the supplied style reference here is v2. No asset replacement is implied.

## Composition and Integration

- For a card or small placement, choose one character, one main object, and one gesture. For a larger educational scene, two characters and a few related objects usually suffice.
- Define the aspect ratio and usable area before generation. Leave breathing room around hands, the book, and accessories. Cropping a torso at its base may be intentional; accidentally cropping a finger is not.
- Keep a genuinely transparent background. Preserve a PNG master with alpha, then a WebP export with alpha if required by its consumer. Do not flatten onto white or black during conversion.
- Inspect the cutout on light and dark backgrounds: no white fringe, colored halo, baked-in checkerboard, or stray pixels. Export defects are not part of the style, even if present in older assets.
- Check the image at its display size: details and fine lines must remain readable. For a tiny icon, use the application's icon system rather than shrinking a narrative scene.
- Keep titles, captions, and quotations in the interface. If a Greek or Hebrew word is essential to the metaphor, supply its exact spelling and check the output; avoid generated pseudo-letters.
- Preserve original references. Add a clearly named file without overwriting an existing illustration by default. Keep the master, exact generation prompt, and references discoverable.
- Use empty web alt text for decorative images. If an image provides necessary information, supply a short action description following the platform's accessibility conventions.

## Framed Variant with a Setting

The cut-out variant (transparent background) stays the default for a feature explanation. Cards a reader taps use the framed variant: a full square frame whose background is a simplified flat setting. It was set on December 1, 2026 with the twelve home cards; their masters, variants and prompts are in `output/imagegen/home-flat-2026-12-01/` (local, ignored by git) and the exact prompts in `apps/expo/src/assets/images/strobi-experiences/prompts.md` and `apps/expo/src/assets/images/home/explore/prompts.md`.

- **The setting is a place, not decoration:** a garden with a wall and an arched bridge, a rainy street with lit windows and a street lamp, a café terrace with a striped awning. A few large simple shapes, flat fills, almost no lines, no texture, no gradient, no realistic light.
- **Paler than the characters:** the setting uses lighter, softer tints of the card's dominant colour, plus at most one muted neighbouring tone (a plum night sky, a warm brown shadow). The characters, their book and Strobi stay clearly in front and readable at 160 px.
- **One dominant colour per card:** a row of cards never repeats one. The twelve home cards use turquoise, rose, coral, red, violet, terracotta, green, yellow, blue, ochre, cyan and lavender.
- **Strobi drawn flat:** one perfectly round periwinkle disc (`#5b7fe5`) with a slightly lighter flat crescent and two dark eyes, no glow, no limbs, no mouth. It is the only periwinkle element, so no card uses a periwinkle or royal-blue dominant when Strobi appears. Its eyes carry the mood as in [Painted Scenes](painted-scenes.md#strobi-in-a-scene).
- **Square, edge to edge,** faces in the upper half: cards crop with `contentFit="cover"`.

Two ways to get there, both with `codex-imagegen edit`:

1. **From a scene described in words:** first the subject without a setting (master prompt + framed lines below, background a flat very pale tint), then a second edit that adds the setting while keeping the subject.
2. **From an existing picture** (a painted scene to translate): one edit, image 1 a framed flat card as style reference, image 2 the picture whose composition, characters and setting are kept.

Framed prompt (one edit from an existing picture):

```text
Image 1 is the STYLE reference only (bible-strong-univers-v1): copy its flat drawing language exactly: large rounded flat masses, monochromatic characters where skin and clothing share one colour family, simple warm faces drawn with a few curves, fine soft midnight-blue lines only for faces, hands, folds and books, no systematic outer outline, and a simplified background made of a few large simple flat shapes in lighter, softer tints of the dominant colour so the characters stay clearly in front. Do not copy its characters, scene or colours.
Image 2 is the SCENE to redraw: keep its composition, framing, characters (count, poses, age, hair, glasses, beard, clothes shapes), the place and the time of day, but redraw everything in the flat style of image 1, with the palette given below. Simplify the setting into a few big shapes; drop small details.
Flat fills only: no gradients, no glow, no realistic light or shadows, no texture, no 3D.
Square, filling the whole canvas edge to edge. Faces in the upper half of the frame, readable at 160 px.
No readable text, letters, numbers, signs, logo or watermark anywhere (books and screens show only simple lines or shapes).
{Strobi line, when Strobi appears}
Palette: {dominant} dominant with {one or two neighbouring shades} and {one muted tone for the setting}, {paper}, {ink}.
```

Setting prompt (second step, after a subject drawn without a setting): image 1 is the flat image to keep, image 2 the place reference; ask to replace the empty background with « a simplified background of that setting, drawn in the same flat style: a few large simple geometric shapes, flat fills, no lines or very few, no texture, no gradient, no realistic light, no small details », in lighter and softer tints of the image's own colour family.

Export for a card: `magick master.png -resize 720x720 -quality 80 card.webp`.

## Master Prompt

Attach one or two gallery images: the first for character drawing, the second if needed for palette or composition. Identify their roles. Text alone cannot guarantee style continuity; compare each output with the references.

```text
Usage: editorial illustration for Bible Strong.
Style: bible-strong-univers-v1, defined in the attached guide.
Reference 1: [file], drawing and character-treatment reference.
Optional reference 2: [file], [palette / composition] reference.
Subject: [one clear action related to reading or study].
Characters: [number, posture, and interaction].
Objects: [main object and essential accessories].
Palette: [world from the table], one dominant color and its shades,
very light paper, midnight-blue or matching dark ink,
one contrasting accent only if useful.
Drawing: flat-color 2D illustration, large rounded organic shapes,
monochromatic characters, skin and clothing in the same color family,
simple warm faces, expressive hands.
No systematic outer outline around silhouettes.
Keep fine, soft lines for faces, hands, folds, and books.
Depth through overlaps and a few secondary fills; clean surface.
Composition: [aspect ratio, placement, display size, and space to preserve].
Background: genuinely transparent, isolated subject without halos.
Text: no readable text, only a few lines suggesting pages.
Avoid: photography, 3D, realistic shadows, dominant gradients, thick outlines,
strong texture, tiny details, cluttered scenery, realistic skin tones,
logos, watermarks, fake transparency checkerboards.
Follow the references' visual language without copying their scene.
```

## Example Briefs

Append each brief below to the master prompt. These are examples for future generation, not illustrations already produced.

### A — A New Comparison Scene

```text
Reference: comparisons-universe.webp for style and palette.
Subject: a reader compares two versions of a passage.
One violet character leans slightly toward two open books,
with one finger on a line in each book. Focused, calm expression.
Dominant violet, lavender and deep-violet covers, very light pages.
Horizontal 3:2 format for a feature card; no other objects.
```

### B — A New Commentary Scene

```text
Reference: commentaries-universe-v2.webp for palette and interaction.
Subject: explaining a passage together.
Two turquoise adults, seen from the waist up. One points to a line
in the open book; the other writes a note on a small card.
Suggest a table with a flat shape.
Turquoise and teal, very pale mint paper; barely perceptible texture.
Horizontal 3:2 format; readable book and hands in the foreground.
```

### C — A New Offline Library Scene

```text
Reference: offline-library.webp for drawing and palette.
Subject: taking a personal library along.
An orange person slips a book into a yellow bag held against their body.
A second book peeks out; no phone, cloud, or scenery.
Dominant orange, yellow accent, off-white pages, fine midnight-blue lines.
Square format, centered subject with margins around the bag and hands.
```

### D — A New Personal Notes Scene

```text
Reference: relations-universe.webp for the character and documents.
Subject: recording a thought while reading.
A coral reader writes on a card beside an open book.
One hand writes while the other holds the page; calm expression.
Coral, cream paper, and a small blue bookmark. No network of links.
Square format for a supporting illustration.
The coral palette is proposed for this brief; it does not automatically
establish an official color for the Notes feature.
```

## Acceptance Check

1. The action and main object are understandable without a caption.
2. The dominant color matches the brief; characters and clothing share a color family.
3. Silhouettes rely on fills; fine lines explain details without a generalized thick outline.
4. Faces, hands, pages, and accessories are coherent; fingers and objects do not merge.
5. The image remains readable at its intended size and fits alongside existing references.
6. Cut out: alpha, margins, and edges are clean on light and dark backgrounds. Framed: the setting stays paler than the characters and fills the square edge to edge.
7. No invented text, unintended symbol, logo, or watermark has been added.
8. The final file, exact prompt, and references are preserved in the project.

To correct an output, name a specific deviation (“remove the thick outer outline, preserve face and hand detail lines”) and retain the other parameters. Avoid vague requests such as “make it flatter” or “remove outlines.”
