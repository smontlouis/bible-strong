# Journey tiles — painted layers (2026-12-12)

Three stacked layers per badge, all 1024x1024 with the same framing, for the hexagonal tile's parallax:
`<badge>-backdrop.png` (opaque, behind: only what lies behind the support), `<badge>-light.png` (transparent, added over the backdrop), `<badge>-object.png` (transparent, in front: the object WITH its support, the low wall under the Bible, the stone ledge under the lamp, running off the bottom and sides).
`<badge>-preview.png` is backdrop + light (additive, `Plus`) + object.

Made with `codex-imagegen` (ChatGPT subscription), quality high, 1024x1024 requested (1254x1254 returned, resized to 1024), `--n 2` each, one variant kept.

## Style reference

The painted style of the character cards: two card backdrops from the published catalog
(`https://media.bible-strong.app/entity-cards/catalog.json`), used as style reference only:
`chemin-collines` for Lire, `cour-nuit` for Persévérer (w768). No portrait with a person was used.

## Steps

1. Backdrop: `edit --image <card backdrop>` → kept read v1, persevere v1.
2. Object: `edit --image <kept backdrop>` (same light and palette) → kept read v1, persevere v2. The backend returned it already transparent; stray specks removed.
   The model drew the objects at about 75% of the width, so I rescaled each to 55% of the width, centred horizontally, and set its base on the painted surface: 72% of the height for the Bible (wall top), 76% for the lamp (ledge top). A soft contact shadow (dark ellipse, blurred, 45–60% opacity) sits under each object inside the object layer, so it travels with the object.
3. Light: `edit --image <backdrop + placed object>`, asked on pure black → kept read v1, persevere v2. The backend made the black partly transparent; I flattened it on black, shifted it so the hot spot sits on the pages (+29 px) / on the flame (+32, −8 px, in 1254 px), then turned black into transparency: alpha = max(R,G,B), colour = RGB / alpha. Added (`Plus`) it gives the generated light; drawn normally it gives almost the same.

## read-backdrop

```text
Image 1 is a STYLE reference only: a background painting from the same collection of collectible cards. Copy its painterly rendering exactly (bold graphic shapes, visible brushwork, warm colorized light, soft atmospheric perspective, animated-series background-painting look), not its composition, place or objects.

Paint a new square background: dawn breaking over the Judean hills. Rolling limestone hills with terraces, a few olive trees and cypresses on the sides, a pale golden sun just rising behind the distant hills slightly above the centre, warm peach and gold light spreading across a clear sky, soft morning mist in the valleys, cool lilac shadows on the hills. In the foreground, the flat top of a low rough limestone wall crosses the frame horizontally, its upper surface at about 72% of the height, empty, as a place where an object will rest. Square frame, painted edge to edge. It will be cropped into a rounded hexagon, so nothing important touches the corners. The centre of the frame stays calm and simple (soft sky, soft wall or haze, few details), because an object will be placed there later; details live toward the edges. No people, no animals, no text, letters, inscriptions, logo or watermark.
```

## read-object

```text
Image 1 is the painted background of this badge: dawn over the Judean hills, with a low limestone wall whose top is at about 70% of the height.

Paint one object that will stand in front of it: an open Bible, an old thick book with a worn leather cover, seen in three-quarter view from slightly above, its pages fanning a little and glowing softly with warm golden morning light, a thin red ribbon bookmark lying across the pages. Same square framing as image 1. Paint it with exactly the same light direction, palette and painterly brushwork as image 1, so that it sits naturally in that scene when laid over it. The object is centred horizontally, about 55% of the frame width, its base at about 70% of the frame height, resting as if on the surface painted there. Paint ONLY the object: everything else is one perfectly flat, uniform pure chroma green #00FF00 filling the whole canvas edge to edge, used only as a key to be removed afterwards: no background scenery, no wall, no table, no cast shadow, no glow or halo around the object, no green anywhere on the object, crisp object edges. No people, no hands, no text, letters, inscriptions, logo or watermark (pages show only soft painted lines suggesting text).
```

## read-light

```text
Image 1 is the full painted scene of this badge: an open Bible resting on a low limestone wall at dawn over the Judean hills.

The pages of the Bible give off light: a warm golden glow rises from the open pages, centred at about 50% of the width and 52% of the height, with soft rays fanning upward and outward toward the sky, strongest just above the pages and fading before the edges of the frame. Paint ONLY that light, as a separate light layer for compositing: soft volumetric glow and gentle rays in the same painterly brushwork as image 1, on a perfectly flat pure black #000000 background filling the whole canvas edge to edge (black means no light; the layer will be added over the scene). Do not paint the object, the scenery or any edges of them: light only. Same square framing as image 1, the light placed exactly where described. No text, no people, no stars, no lens flare rings.
```

## persevere-backdrop

```text
Image 1 is a STYLE reference only: a background painting from the same collection of collectible cards. Copy its painterly rendering exactly (bold graphic shapes, visible brushwork, warm colorized light, soft atmospheric perspective, animated-series background-painting look), not its composition, place or objects.

Paint a new square background: a quiet stone room of an ancient house at night. Rough stone walls in deep blues and blue-greys, a small arched window on one side showing a night sky with a few stars, a hanging cloth and a clay jar in the shadows near the edges. A soft warm golden glow lights the centre of the back wall, as if from a small flame in front of it (the flame itself is not painted). In the foreground, the flat top of a worn stone ledge crosses the frame horizontally, its upper surface at about 72% of the height, empty, as a place where an object will rest. Mostly deep night blues, the warm glow only at the centre. Square frame, painted edge to edge. It will be cropped into a rounded hexagon, so nothing important touches the corners. The centre of the frame stays calm and simple (soft sky, soft wall or haze, few details), because an object will be placed there later; details live toward the edges. No people, no animals, no text, letters, inscriptions, logo or watermark.
```

## persevere-object

```text
Image 1 is the painted background of this badge: a quiet stone room at night in deep blues, with a stone ledge whose top is at about 70% of the height and a warm glow at the centre of the back wall.

Paint one object that will stand in front of it: an ancient clay oil lamp of biblical times, a small hand-shaped terracotta lamp with a round body, a filling hole and a short pinched spout, its spout holding a bright tall flame of warm gold and white. The lamp is seen from a slight three-quarter view at eye level; the flame lights the top of the clay warmly, the rest of the clay falls into deep blue night shadow. Same square framing as image 1. Paint it with exactly the same light direction, palette and painterly brushwork as image 1, so that it sits naturally in that scene when laid over it. The object is centred horizontally, about 55% of the frame width, its base at about 70% of the frame height, resting as if on the surface painted there. Paint ONLY the object: everything else is one perfectly flat, uniform pure chroma green #00FF00 filling the whole canvas edge to edge, used only as a key to be removed afterwards: no background scenery, no wall, no table, no cast shadow, no glow or halo around the object, no green anywhere on the object, crisp object edges. No people, no hands, no text, letters, inscriptions, logo or watermark (pages show only soft painted lines suggesting text).
```

## persevere-light

```text
Image 1 is the full painted scene of this badge: an ancient clay oil lamp on a stone ledge in a dark stone room at night; its flame is at about 72% of the width and 40% of the height.

The flame gives off light: a warm golden halo centred on the flame (about 72% of the width, 40% of the height), soft and round, with a few gentle long rays radiating from it, and a broad faint warm glow spilling onto the space around it, fading before the edges of the frame. Paint ONLY that light, as a separate light layer for compositing: soft volumetric glow and gentle rays in the same painterly brushwork as image 1, on a perfectly flat pure black #000000 background filling the whole canvas edge to edge (black means no light; the layer will be added over the scene). Do not paint the object, the scenery or any edges of them: light only. Same square framing as image 1, the light placed exactly where described. No text, no people, no stars, no lens flare rings.
```


## Two planes (second pass, same day)

The support moved from the backdrop to the front layer, so the object never slides on it.

1. Support mask: `edit --image <kept backdrop>` with `prompts/<badge>-support.txt` (keep only the wall / ledge, chroma green elsewhere), variant 2 kept, keyed. It lines up with the original backdrop (mean difference under 1%), so it serves only as a MASK: the front layer takes the original backdrop's pixels under it, then the placed object and its contact shadow over them.
2. Backdrop without support: `edit --image <kept backdrop>` with `prompts/<badge>-backonly.txt`, variant 1 kept: the hills continue down a grassy slope; the room's back wall continues down to a stone floor, the jar now standing on it (its top shows just above the ledge).
3. The light layer is unchanged.

### read-support

```text
Image 1 is a painted background. Keep ONLY the low limestone wall in the foreground (with the grass and small plants growing at its foot), exactly as painted in image 1: same position, size, shape, stones, colours, light and brushwork, pixel for pixel; the wall runs off the left, right and bottom edges. Remove everything behind the top of the wall (sky, hills, trees). Everything else is one perfectly flat, uniform pure chroma green #00FF00 filling the rest of the canvas, used only as a key to be removed afterwards: no shadow, no gradient, no green on the kept part, crisp edges. No text, no people.
```

### read-backonly

```text
Image 1 is a painted background: dawn over the Judean hills with a low limestone wall in the foreground. Repaint the same image WITHOUT the low wall and the grass at its foot: in its place, continue the scene downward naturally, a gentle grassy slope with soft golden morning light and a few olive trees and terraces descending toward the bottom of the frame. Keep everything above the wall exactly as in image 1 (sky, sun, hills, olive tree, cypresses): same framing, colours, light and painterly brushwork. Square, painted edge to edge. No wall, no object in the centre, no people, no text.
```

### persevere-support

```text
Image 1 is a painted background. Keep ONLY the stone ledge in the foreground (its flat top and its front face down to the bottom of the frame), exactly as painted in image 1: same position, size, shape, stones, colours, light and brushwork, pixel for pixel; the ledge runs off the left, right and bottom edges. Remove everything behind the top of the ledge (the back wall, the window, the cloth, the jar). Everything else is one perfectly flat, uniform pure chroma green #00FF00 filling the rest of the canvas, used only as a key to be removed afterwards: no shadow, no gradient, no green on the kept part, crisp edges. No text, no people.
```

### persevere-backonly

```text
Image 1 is a painted background: a stone room at night with a stone ledge in the foreground. Repaint the same image WITHOUT the stone ledge: in its place, continue the back wall of rough stone blocks downward to a dim stone floor near the bottom of the frame, in the same deep blues with the warm glow fading downward. Keep everything above the ledge exactly as in image 1 (the back wall, the glow at its centre, the arched window with the night sky, the hanging cloth, the clay jar, now standing on the floor): same framing, colours, light and painterly brushwork. Square, painted edge to edge. No ledge, no object in the centre, no people, no text.
```

