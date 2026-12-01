# Bible Strong Painted Scenes

**Identifier: `bible-strong-peinture-v1` · Guide version: 1 · November 30, 2026**

The second illustration chapter of the [Bible Strong Brand Guidelines](../charte-graphique.md). It writes down the painted style already used by the biblical portraits, the places, the Atlas cards, the Timeline paintings and the backgrounds of the daily meditations, and extends it to the scenes of the app's home.

## Short Definition

**A painted frame in the manner of modern animated-series concept art: sculpted, angular faces in clean graphic planes, large expressive eyes, hair as painted masses, scenery with bold shapes and visible brushwork, one clear light per image.** Every image is a whole frame with its own setting; it is not cut out.

## Which Style Where

Bible Strong keeps two illustration styles, each with its own job.

| Style | Shows | Used for |
| --- | --- | --- |
| **Painted Scenes** (`bible-strong-peinture-v1`, this guide) | Complete pictures of people, places and moments, from the Bible or from today, with a painted setting | Every picture the reader looks at as a picture: the backgrounds of the daily meditations and of the verse of the day, portraits, places, Atlas cards, Timeline paintings |
| **Illustrated Worlds** (`bible-strong-univers-v1`, [guide](illustrations.md)) | Entry cards and a feature of the app at work | Cards a reader taps, framed with a pale simplified setting: the home's « Avec Strobi » and « Explorer » and Strobi's experiences (since December 1, 2026). Explaining a tool, usually cut out: feature sections of the public site, onboarding proposals, the new-tab screen, empty states |

A row or grid of cards never mixes the two styles. A painted backdrop (the verse of the day, a meditation) may stand on the same screen as flat cards. A new surface that holds neither (an icon, a control) uses the app's icon system, not an illustration.

## Recipe

Images are generated with the `codex-imagegen` skill (`codex-imagegen edit`).

- **Reference image, always first:** `~/Projects/bible-strong/portraits/decors/reference-grid.png`, a grid of close-ups from one animated series. It stays outside the repository on purpose: it is a style reference made of third-party stills, never published. If it is missing, say so instead of generating without it.
- **Further references:** validated portraits when a known biblical person appears (see the Timeline's `paint.py` in `~/Projects/bible-strong/portraits/timeline/work/`), or `design/store/assets/strobi.png` when Strobi appears.
- **Size:** request `1024x1024`; the backend returns 1254 px. Masters stay square so a card can crop them.

Prompt template (fill the three slots, keep the rest word for word):

```text
The first attached image is a grid of character close-ups from one animated series. Use it only as a style reference for its painterly rendering, and create one single new image, not a grid: one painted frame from the same series.

The moment: {scene}

Composition: a square frame with one clear subject in the central third of the image, readable even at thumbnail size: strong silhouettes, one large simple shape against a calmer background, real depth. {camera}

Rendering: match the reference. Sculpted, angular faces painted with clean graphic planes, strong stylized features, large expressive eyes with defined lids, thick graphic eyebrows, painted skin with subtle texture and colorized shadows, hair as large painted masses with a few selective strands. The scenery has bold graphic shapes and visible brushwork, like the background paintings of the same series, not a realistic matte painting. Light: {light}. Atmospheric perspective gives depth.

{world} Do not copy any character from the grid. Hands are relaxed, closed or partly hidden. No text, letters, inscriptions, logo, watermark or signature, no halo.
```

`{world}` is « This is the ancient world of the Bible: no modern objects. » for biblical scenes, or « This is today's world, painted as if it were part of the series: plain contemporary clothes, no phone screens, no brands. » for the reader's world.

## Writing a Scene

- **One person, one action, one feeling.** Name the emotion of every visible person: the model paints what is written and guesses the rest.
- **Describe each person physically:** age, heritage, skin, hair, clothes. Without it, faces drift toward one default.
- **Vary the series.** Across a set of cards, change the place, the time of day and the light for each image, and vary heritage, skin, age and gender. Two cards of one screen never share a setting.
- **Camera:** eye level, a side or three-quarter view, the subject in the central third, nothing large in the foreground.
- **Light:** one short phrase per image from a varied palette (first light in mist, noon in a library, rain at night under a streetlamp, lamp light in a dark kitchen, blue hour on a roof, summer string lights).
- **Biblical content follows the Timeline's rules:** God is never a figure, spiritual beings have no readable face, Scripture decides the details.

## Strobi in a Scene

Strobi is the only character drawn from the app itself. In every painting:

- a perfectly round periwinkle-blue sphere (`#5b7fe5`) with two dark eyes, floating at about head height, the size of a person's head, with a soft inner glow and a rim light;
- **no arms, hands, legs, mouth, nose or hair**; objects rest near it, it never holds anything;
- its eyes carry the mood: closed downward arcs for calm (devotion), tall capsules for attention (study), upward arcs for joy (teaching).

Strobi accompanies a person; the person carries the action.

## Delivery and Checks

1. Look at every result at full size and at card size (about 160 px): faces readable, Strobi unchanged, no invented text, no extra head or limb.
2. Keep the raw outputs, the exact prompt files and the selection in a durable folder (`output/imagegen/<subject>-<date>/` for app work, `~/Projects/bible-strong/portraits/` for the entity and Timeline series).
3. Export for a card: `magick master.png -resize 480x480 -quality 78 card.webp`. Crop with `object-fit: cover` and keep faces in the upper part of the frame.
4. Replacing a shipped image, or putting a new one in the app, waits for the owner's go.
