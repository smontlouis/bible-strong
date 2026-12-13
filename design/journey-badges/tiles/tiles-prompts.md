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


## The six other badges (third pass, same day)

Eight step families now: Garder split into Surligner (`highlight`) and Annoter (`note`). File names use these ids:
`highlight`, `note`, `build`, `deepen`, `meditate`, `meet`. `tiles-overview.png` shows the eight previews.

Same two-plane result, by a shorter path (the object painted on its support directly):

1. Backdrop with an empty support: `edit --image <card backdrop>` (style reference only).
2. Scene: `edit --image <kept backdrop>` adds the object on the support, with its contact shadow.
3. In parallel: the support-and-object mask (`edit --image <scene>`, keep only them on chroma green; used only as a mask over the scene's own pixels, mean difference 0.5–2%), the backdrop without the support (`edit --image <kept backdrop>`; for `deepen`, the scene without the well, the paved ground stays), and the light (`edit --image <scene>`, on black, turned into luminance alpha).

| Badge | Card backdrop (style) | Backdrop | Scene | Mask | Back | Light |
|---|---|---|---|---|---|---|
| highlight | salle-scribe | v1 | v1 | v1 | v1 | v1 |
| note | maison-interieur | v1 | v2 | v1 | v1 | v1 |
| build | atelier | v1 | v2 | v1 | v2 | v1 |
| deepen | puits | v1 | v2 | v2 | v1 | v1 |
| meditate | oliveraie | v2 | v1 | v1 | v1 | v1 |
| meet | tentes | v1 | v2 | v1 | v2 | v2 |

### highlight-backdrop

```text
Image 1 is a STYLE reference only: a background painting from the same collection of collectible cards. Copy its painterly rendering exactly (bold graphic shapes, visible brushwork, warm colorized light, soft atmospheric perspective, animated-series background-painting look), not its composition, place or objects.

Paint a new square background: a scribe's room of biblical times in clear morning light: shelves of clay scroll jars and rolled scrolls on the sides, a high window casting soft slanting beams of warm light through faint dust, warm wooden and ochre tones, the back wall plain and softly lit at the centre. In the foreground, the flat top of a wide wooden writing table crosses the frame horizontally, its upper surface at about 72% of the height, empty, as a place where an object will rest. Square frame, painted edge to edge. It will be cropped into a rounded hexagon, so nothing important touches the corners. The centre of the frame stays calm and simple (few details), because an object will be placed there later; details live toward the edges. No people, no animals, no text, letters, inscriptions, logo or watermark.
```

### highlight-scene

```text
Image 1 is the painted background of this badge. Paint the same image with one object resting on the wooden writing table: an unrolled parchment scroll lying open across the table, its two carved wooden rollers at the sides, its columns of writing painted only as soft brown strokes; one single line in the middle is covered by a bright band of golden light, like a line highlighted with light. Keep everything else exactly as in image 1: same framing, scenery, colours and light. The object is centred horizontally, about 55% of the frame width, resting naturally on the surface with a soft contact shadow, lit by the scene's own light, in the same painterly brushwork. No people, no hands, no text, letters or inscriptions (writing only as soft painted strokes), no logo.
```

### highlight-support

```text
Image 1 is a painted scene. Keep ONLY the wooden writing table (its whole top and front, with the red cloth hanging on it) and the scroll lying on it, exactly as painted in image 1: same position, size, shape, colours, light and brushwork, pixel for pixel; anything of it that touches the edges of the frame keeps running off them. Remove everything behind it. Everything else is one perfectly flat, uniform pure chroma green #00FF00 filling the rest of the canvas, used only as a key to be removed afterwards: no shadow, no gradient, no green on the kept part, crisp edges. No text, no people.
```

### highlight-backonly

```text
Image 1 is a painted background. Repaint the same image WITHOUT the table and the scroll: the room's floor of packed earth with a woven rug continues down to the bottom of the frame, the shelves and the back wall unchanged. Keep everything else exactly as in image 1: same framing, colours, light and painterly brushwork. Square, painted edge to edge. No object in the centre, no people, no text.
```

### highlight-light

```text
Image 1 is the full painted scene of this badge.

The object gives off light: a warm golden light rising from the highlighted line in the middle of the scroll, with soft rays fanning upward, strongest on the object and fading before the edges of the frame. Paint ONLY that light, as a separate light layer for compositing: soft volumetric glow and gentle rays in the same painterly brushwork as image 1, on a perfectly flat pure black #000000 background filling the whole canvas edge to edge (black means no light; the layer will be added over the scene). Do not paint the object, the scenery or any of their edges: light only. Same square framing as image 1, the light placed exactly on the object. No text, no people, no lens flare rings.
```

### note-backdrop

```text
Image 1 is a STYLE reference only: a background painting from the same collection of collectible cards. Copy its painterly rendering exactly (bold graphic shapes, visible brushwork, warm colorized light, soft atmospheric perspective, animated-series background-painting look), not its composition, place or objects.

Paint a new square background: a small upper room of an ancient house at blue hour: rough plastered walls in cool blues and lilacs, a small arched window on one side with a deep blue evening sky and a single first star, a little lamp burning in a wall niche on the other side, a woven cloth hanging; the back wall plain at the centre. In the foreground, the flat top of a worn wooden desk crosses the frame horizontally, its upper surface at about 72% of the height, empty, as a place where an object will rest. Square frame, painted edge to edge. It will be cropped into a rounded hexagon, so nothing important touches the corners. The centre of the frame stays calm and simple (few details), because an object will be placed there later; details live toward the edges. No people, no animals, no text, letters, inscriptions, logo or watermark.
```

### note-scene

```text
Image 1 is the painted background of this badge. Paint the same image with one object resting on the wooden desk: an open book with a small slip of parchment tucked in its margin, the slip covered with handwritten strokes, a feather quill resting across the open pages and a small round clay inkpot beside the book. Keep everything else exactly as in image 1: same framing, scenery, colours and light. The object is centred horizontally, about 55% of the frame width, resting naturally on the surface with a soft contact shadow, lit by the scene's own light, in the same painterly brushwork. No people, no hands, no text, letters or inscriptions (writing only as soft painted strokes), no logo.
```

### note-support

```text
Image 1 is a painted scene. Keep ONLY the wooden desk (its whole top and front) and the open book, quill and inkpot on it, exactly as painted in image 1: same position, size, shape, colours, light and brushwork, pixel for pixel; anything of it that touches the edges of the frame keeps running off them. Remove everything behind it. Everything else is one perfectly flat, uniform pure chroma green #00FF00 filling the rest of the canvas, used only as a key to be removed afterwards: no shadow, no gradient, no green on the kept part, crisp edges. No text, no people.
```

### note-backonly

```text
Image 1 is a painted background. Repaint the same image WITHOUT the desk and everything on it: the plastered wall continues down to a floor of pale stone near the bottom of the frame, the niche lamp, cloth and window unchanged. Keep everything else exactly as in image 1: same framing, colours, light and painterly brushwork. Square, painted edge to edge. No object in the centre, no people, no text.
```

### note-light

```text
Image 1 is the full painted scene of this badge.

The object gives off light: a soft warm glow rising from the open pages of the book, gentle and intimate, with a few faint rays, strongest on the object and fading before the edges of the frame. Paint ONLY that light, as a separate light layer for compositing: soft volumetric glow and gentle rays in the same painterly brushwork as image 1, on a perfectly flat pure black #000000 background filling the whole canvas edge to edge (black means no light; the layer will be added over the scene). Do not paint the object, the scenery or any of their edges: light only. Same square framing as image 1, the light placed exactly on the object. No text, no people, no lens flare rings.
```

### build-backdrop

```text
Image 1 is a STYLE reference only: a background painting from the same collection of collectible cards. Copy its painterly rendering exactly (bold graphic shapes, visible brushwork, warm colorized light, soft atmospheric perspective, animated-series background-painting look), not its composition, place or objects.

Paint a new square background: a scholar's workshop under a canvas awning in warm late-afternoon light: wooden shelves with codices, rolled scrolls and clay jars on the sides, a sunlit street with white walls and a palm tree far behind through the open front, warm golden haze in the centre. In the foreground, the flat top of a large sturdy wooden work table crosses the frame horizontally, its upper surface at about 72% of the height, empty, as a place where an object will rest. Square frame, painted edge to edge. It will be cropped into a rounded hexagon, so nothing important touches the corners. The centre of the frame stays calm and simple (few details), because an object will be placed there later; details live toward the edges. No people, no animals, no text, letters, inscriptions, logo or watermark.
```

### build-scene

```text
Image 1 is the painted background of this badge. Paint the same image with one object resting on the work table: the work of a study being built: a stack of three thick codices tied with a cord, several loose parchment sheets spread in a fan beside them, one sheet held down by a smooth stone, and a reed pen. Keep everything else exactly as in image 1: same framing, scenery, colours and light. The object is centred horizontally, about 55% of the frame width, resting naturally on the surface with a soft contact shadow, lit by the scene's own light, in the same painterly brushwork. No people, no hands, no text, letters or inscriptions (writing only as soft painted strokes), no logo.
```

### build-support

```text
Image 1 is a painted scene. Keep ONLY the work table (its whole top and front, with the jars and rolled scrolls stored beneath it) and the codices, sheets, stone and pen on it, exactly as painted in image 1: same position, size, shape, colours, light and brushwork, pixel for pixel; anything of it that touches the edges of the frame keeps running off them. Remove everything behind it. Everything else is one perfectly flat, uniform pure chroma green #00FF00 filling the rest of the canvas, used only as a key to be removed afterwards: no shadow, no gradient, no green on the kept part, crisp edges. No text, no people.
```

### build-backonly

```text
Image 1 is a painted background. Repaint the same image WITHOUT the work table and everything on and under it: the workshop floor of beaten earth continues down to the bottom of the frame, the shelves, awning and sunlit street unchanged. Keep everything else exactly as in image 1: same framing, colours, light and painterly brushwork. Square, painted edge to edge. No object in the centre, no people, no text.
```

### build-light

```text
Image 1 is the full painted scene of this badge.

The object gives off light: a warm golden glow pooling over the stack of codices and the fanned sheets, with soft rays rising from them, strongest on the object and fading before the edges of the frame. Paint ONLY that light, as a separate light layer for compositing: soft volumetric glow and gentle rays in the same painterly brushwork as image 1, on a perfectly flat pure black #000000 background filling the whole canvas edge to edge (black means no light; the layer will be added over the scene). Do not paint the object, the scenery or any of their edges: light only. Same square framing as image 1, the light placed exactly on the object. No text, no people, no lens flare rings.
```

### deepen-backdrop

```text
Image 1 is a STYLE reference only: a background painting from the same collection of collectible cards. Copy its painterly rendering exactly (bold graphic shapes, visible brushwork, warm colorized light, soft atmospheric perspective, animated-series background-painting look), not its composition, place or objects.

Paint a new square background: a quiet village courtyard of biblical times at bright midday: sunlit pale stone walls, a palm tree and a fig tree at the sides, a clear blue sky with a few soft clouds, the far wall plain at the centre. In the foreground, a paved stone ground crosses the frame horizontally, its upper surface at about 72% of the height, empty, as a place where an object will rest. Square frame, painted edge to edge. It will be cropped into a rounded hexagon, so nothing important touches the corners. The centre of the frame stays calm and simple (few details), because an object will be placed there later; details live toward the edges. No people, no animals, no text, letters, inscriptions, logo or watermark.
```

### deepen-scene

```text
Image 1 is the painted background of this badge. Paint the same image with one object resting on the paved ground: an ancient round stone well with a wooden crossbeam, a rope and a wooden bucket on its rim, seen slightly from above so the dark water deep inside shows, with a glint of light shining up from the depth. Keep everything else exactly as in image 1: same framing, scenery, colours and light. The object is centred horizontally, about 55% of the frame width, resting naturally on the surface with a soft contact shadow, lit by the scene's own light, in the same painterly brushwork. No people, no hands, no text, letters or inscriptions (writing only as soft painted strokes), no logo.
```

### deepen-support

```text
Image 1 is a painted scene. Keep ONLY the stone well with its wooden crossbeam, rope and bucket, together with all the paved ground of the courtyard, exactly as painted in image 1: same position, size, shape, colours, light and brushwork, pixel for pixel; anything of it that touches the edges of the frame keeps running off them. Remove everything behind it. Everything else is one perfectly flat, uniform pure chroma green #00FF00 filling the rest of the canvas, used only as a key to be removed afterwards: no shadow, no gradient, no green on the kept part, crisp edges. No text, no people.
```

### deepen-backonly

```text
Image 1 is a painted background. Repaint the same image WITHOUT the well, its crossbeam, rope and bucket: the paved courtyard ground continues where the well stood, the walls, trees and sky unchanged. Keep everything else exactly as in image 1: same framing, colours, light and painterly brushwork. Square, painted edge to edge. No object in the centre, no people, no text.
```

### deepen-light

```text
Image 1 is the full painted scene of this badge.

The object gives off light: a column of soft golden-white light rising up out of the mouth of the well from the water deep inside, glowing at the rim and fading upward, strongest on the object and fading before the edges of the frame. Paint ONLY that light, as a separate light layer for compositing: soft volumetric glow and gentle rays in the same painterly brushwork as image 1, on a perfectly flat pure black #000000 background filling the whole canvas edge to edge (black means no light; the layer will be added over the scene). Do not paint the object, the scenery or any of their edges: light only. Same square framing as image 1, the light placed exactly on the object. No text, no people, no lens flare rings.
```

### meditate-backdrop

```text
Image 1 is a STYLE reference only: a background painting from the same collection of collectible cards. Copy its painterly rendering exactly (bold graphic shapes, visible brushwork, warm colorized light, soft atmospheric perspective, animated-series background-painting look), not its composition, place or objects.

Paint a new square background: a quiet stream among olive trees at twilight: old twisted olive trees at the sides, a still stream reflecting a lavender and deep blue sky with a thin crescent moon and the first stars, soft mist over the water, distant dark hills; the centre calm and open. In the foreground, a grassy bank of the stream crosses the frame horizontally, its upper surface at about 72% of the height, empty, as a place where an object will rest. Square frame, painted edge to edge. It will be cropped into a rounded hexagon, so nothing important touches the corners. The centre of the frame stays calm and simple (few details), because an object will be placed there later; details live toward the edges. No people, no animals, no text, letters, inscriptions, logo or watermark.
```

### meditate-scene

```text
Image 1 is the painted background of this badge. Paint the same image with one object resting on the grassy bank: a young olive tree planted by the stream, its roots gripping the bank at the water's edge, silvery-green leaves, a few olives, its crown reaching about the upper quarter of the frame. Keep everything else exactly as in image 1: same framing, scenery, colours and light. The object is centred horizontally, about 55% of the frame width, resting naturally on the surface with a soft contact shadow, lit by the scene's own light, in the same painterly brushwork. No people, no hands, no text, letters or inscriptions (writing only as soft painted strokes), no logo.
```

### meditate-support

```text
Image 1 is a painted scene. Keep ONLY the grassy bank in the foreground (its grass and stones) and the young olive tree standing on it with its roots, exactly as painted in image 1: same position, size, shape, colours, light and brushwork, pixel for pixel; anything of it that touches the edges of the frame keeps running off them. Remove everything behind it. Everything else is one perfectly flat, uniform pure chroma green #00FF00 filling the rest of the canvas, used only as a key to be removed afterwards: no shadow, no gradient, no green on the kept part, crisp edges. No text, no people.
```

### meditate-backonly

```text
Image 1 is a painted background. Repaint the same image WITHOUT the grassy bank and the young olive tree: the still stream continues down to the bottom of the frame, reflecting the sky, the old olive trees at the sides, the moon and the hills unchanged. Keep everything else exactly as in image 1: same framing, colours, light and painterly brushwork. Square, painted edge to edge. No object in the centre, no people, no text.
```

### meditate-light

```text
Image 1 is the full painted scene of this badge.

The object gives off light: a soft silver and pale gold glow around the crown of the young olive tree, like moonlight gathered in its leaves, with a faint shimmer reaching down toward its roots, strongest on the object and fading before the edges of the frame. Paint ONLY that light, as a separate light layer for compositing: soft volumetric glow and gentle rays in the same painterly brushwork as image 1, on a perfectly flat pure black #000000 background filling the whole canvas edge to edge (black means no light; the layer will be added over the scene). Do not paint the object, the scenery or any of their edges: light only. Same square framing as image 1, the light placed exactly on the object. No text, no people, no lens flare rings.
```

### meet-backdrop

```text
Image 1 is a STYLE reference only: a background painting from the same collection of collectible cards. Copy its painterly rendering exactly (bold graphic shapes, visible brushwork, warm colorized light, soft atmospheric perspective, animated-series background-painting look), not its composition, place or objects.

Paint a new square background: the open front of a large nomad tent at golden hour: heavy woven cloth and striped rugs framing the sides, beyond the opening a warm desert valley with distant tents, palm trees and soft hills under a golden sky. In the foreground, the flat top of a low wooden table covered with a woven cloth crosses the frame horizontally, its upper surface at about 72% of the height, empty, as a place where an object will rest. Square frame, painted edge to edge. It will be cropped into a rounded hexagon, so nothing important touches the corners. The centre of the frame stays calm and simple (few details), because an object will be placed there later; details live toward the edges. No people, no animals, no text, letters, inscriptions, logo or watermark.
```

### meet-scene

```text
Image 1 is the painted background of this badge. Paint the same image with one object resting on the low cloth-covered table: a welcome meal set for guests: a round flat loaf of bread on a woven tray, a tall clay jug, two clay cups and a small bowl of dates. Keep everything else exactly as in image 1: same framing, scenery, colours and light. The object is centred horizontally, about 55% of the frame width, resting naturally on the surface with a soft contact shadow, lit by the scene's own light, in the same painterly brushwork. No people, no hands, no text, letters or inscriptions (writing only as soft painted strokes), no logo.
```

### meet-support

```text
Image 1 is a painted scene. Keep ONLY the low table with its striped cloth and fringes, the meal on it (bread, jug, cups, dates) and the rug below it, exactly as painted in image 1: same position, size, shape, colours, light and brushwork, pixel for pixel; anything of it that touches the edges of the frame keeps running off them. Remove everything behind it. Everything else is one perfectly flat, uniform pure chroma green #00FF00 filling the rest of the canvas, used only as a key to be removed afterwards: no shadow, no gradient, no green on the kept part, crisp edges. No text, no people.
```

### meet-backonly

```text
Image 1 is a painted background. Repaint the same image WITHOUT the low table and the meal: the rug-covered floor of the tent continues down to the bottom of the frame, the tent cloths and the desert valley beyond unchanged. Keep everything else exactly as in image 1: same framing, colours, light and painterly brushwork. Square, painted edge to edge. No object in the centre, no people, no text.
```

### meet-light

```text
Image 1 is the full painted scene of this badge.

The object gives off light: a warm golden glow over the bread, the jug and the cups, like the light of a shared meal, with soft rays rising from the table, strongest on the object and fading before the edges of the frame. Paint ONLY that light, as a separate light layer for compositing: soft volumetric glow and gentle rays in the same painterly brushwork as image 1, on a perfectly flat pure black #000000 background filling the whole canvas edge to edge (black means no light; the layer will be added over the scene). Do not paint the object, the scenery or any of their edges: light only. Same square framing as image 1, the light placed exactly on the object. No text, no people, no lens flare rings.
```


## Keep and Annotate repainted (2026-12-13)

The first `highlight` and `note` showed a bare back wall at the centre (the backdrop prompts asked for it) and an object lying flat on a table at 72% of the height, so the top of the object sat at 60–62% of the badge, against 42–46% for the others. Both are repainted by the same path as the six others, with a view through an opening at the centre, the table at about 64%, and the object raised on a slanted stand, its top at about 43–45%. These files replace the first ones (still in git history).

| Badge | Card backdrop (style) | Backdrop | Scene | Mask | Back | Light |
|---|---|---|---|---|---|---|
| highlight | salle-scribe | v1 | v2 of the narrower prompt (`highlight-scene-b`) | v2 | v1 | v2 |
| note | maison-interieur | v1 | v2 | v1 | v2 | v1 |

A first `highlight` scene with a wider scroll (about 60% of the width) was set aside: on the badge it covered the arch and half of the laurel.

The app's layers are these 1024 px files resized to 512 px WebP (quality 85); the thumbnail is backdrop + light (`Screen`) + object, cut to the centre 450×512 and resized to 264×300.

### highlight-backdrop (2026-12-13)

```text
Image 1 is a STYLE reference only: a background painting from the same collection of collectible cards. Copy its painterly rendering exactly (bold graphic shapes, visible brushwork, warm colorized light, soft atmospheric perspective, animated-series background-painting look), not its composition, place or objects.

Paint a new square background: a scribe's room of biblical times in clear morning light. The back wall is opened at the centre by a wide stone arch giving onto a sunlit view of Jerusalem: flat-roofed pale limestone houses climbing a hill, a few cypresses and olive trees, a soft golden morning haze and a pale warm sky. Warm slanting beams of light come in through the arch, with faint dust in the air. On the sides, wooden shelves of clay scroll jars and rolled scrolls, a hanging red cloth, warm wooden and ochre tones. In the foreground, the flat top of a wide wooden writing table crosses the frame horizontally, its upper surface at about 64% of the height, empty, as a place where an object will rest. Square frame, painted edge to edge. It will be cropped into a rounded hexagon, so nothing important touches the corners. The view in the centre is soft and atmospheric, lighter in value and simple in detail, so that an object placed in front of it later stands out clearly; the richer details live toward the edges. No people, no animals, no text, letters, inscriptions, logo or watermark.
```

### highlight-scene-b (2026-12-13)

```text
Image 1 is the painted background of this badge. Paint the same image with one object resting on the wooden writing table: a low slanted wooden reading stand, and lying open on it a large unrolled parchment scroll, tilted up toward the viewer so it stands up into the frame, its two carved wooden rollers at the sides, its columns of writing painted only as soft brown strokes; one single line in the middle is covered by a bright band of golden light, like a line highlighted with light. Keep everything else exactly as in image 1: same framing, scenery, colours and light. The object is centred horizontally, about 46% of the frame width, a compact scroll on a small stand, and it rises into the frame: its top reaches about 42% of the frame height, in front of the view through the opening, while it rests naturally on the surface with a soft contact shadow, lit by the scene's own light, in the same painterly brushwork. No people, no hands, no text, letters or inscriptions (writing only as soft painted strokes), no logo.
```

### highlight-support (2026-12-13)

```text
Image 1 is a painted scene. Keep ONLY the wooden writing table (its whole top and front, with the red cloth hanging on it), the slanted wooden reading stand and the open scroll on it, exactly as painted in image 1: same position, size, shape, colours, light and brushwork, pixel for pixel; anything of it that touches the edges of the frame keeps running off them. Remove everything behind it. Everything else is one perfectly flat, uniform pure chroma green #00FF00 filling the rest of the canvas, used only as a key to be removed afterwards: no shadow, no gradient, no green on the kept part, crisp edges. No text, no people.
```

### highlight-backonly (2026-12-13)

```text
Image 1 is a painted background. Repaint the same image WITHOUT the writing table and the red cloth on it: the room's floor of packed earth with a woven rug continues down to the bottom of the frame, the shelves, the arch and the sunlit view of the city unchanged. Keep everything else exactly as in image 1: same framing, colours, light and painterly brushwork. Square, painted edge to edge. No object in the centre, no people, no text.
```

### highlight-light (2026-12-13)

```text
Image 1 is the full painted scene of this badge.

The object gives off light: a warm golden light rising from the highlighted line in the middle of the scroll, with soft rays fanning upward, strongest on the object and fading before the edges of the frame. Paint ONLY that light, as a separate light layer for compositing: soft volumetric glow and gentle rays in the same painterly brushwork as image 1, on a perfectly flat pure black #000000 background filling the whole canvas edge to edge (black means no light; the layer will be added over the scene). Do not paint the object, the scenery or any of their edges: light only. Same square framing as image 1, the light placed exactly on the object. No text, no people, no lens flare rings.
```

### note-backdrop (2026-12-13)

```text
Image 1 is a STYLE reference only: a background painting from the same collection of collectible cards. Copy its painterly rendering exactly (bold graphic shapes, visible brushwork, warm colorized light, soft atmospheric perspective, animated-series background-painting look), not its composition, place or objects.

Paint a new square background: a small upper room of an ancient house at blue hour, rough plastered walls in cool blues and lilacs. The back wall is opened at the centre by a wide arched window giving onto a town at dusk: flat roofs and a few domes in soft blues and violets, some small windows glowing with warm lamplight, distant hills, and a deep blue evening sky fading to a pale warm glow at the horizon, with a single first star. On one side a little oil lamp burns in a wall niche; on the other a woven cloth hangs. In the foreground, the flat top of a worn wooden desk crosses the frame horizontally, its upper surface at about 64% of the height, empty, as a place where an object will rest. Square frame, painted edge to edge. It will be cropped into a rounded hexagon, so nothing important touches the corners. The view in the centre is soft and atmospheric, lighter in value and simple in detail, so that an object placed in front of it later stands out clearly; the richer details live toward the edges. No people, no animals, no text, letters, inscriptions, logo or watermark.
```

### note-scene (2026-12-13)

```text
Image 1 is the painted background of this badge. Paint the same image with one object resting on the wooden desk: a large open book standing on a small slanted wooden book rest so its pages face the viewer, a small slip of parchment covered with handwritten strokes tucked in its margin, a feather quill resting across the open pages, and a small round clay inkpot on the desk beside the book rest. Keep everything else exactly as in image 1: same framing, scenery, colours and light. The object is centred horizontally, about 60% of the frame width, and it rises well into the frame: its top reaches about 40% of the frame height, in front of the view through the opening, while it rests naturally on the surface with a soft contact shadow, lit by the scene's own light, in the same painterly brushwork. No people, no hands, no text, letters or inscriptions (writing only as soft painted strokes), no logo.
```

### note-support (2026-12-13)

```text
Image 1 is a painted scene. Keep ONLY the wooden desk (its whole top and front), the slanted wooden book rest, the open book with its parchment slip and quill, and the clay inkpot, exactly as painted in image 1: same position, size, shape, colours, light and brushwork, pixel for pixel; anything of it that touches the edges of the frame keeps running off them. Remove everything behind it. Everything else is one perfectly flat, uniform pure chroma green #00FF00 filling the rest of the canvas, used only as a key to be removed afterwards: no shadow, no gradient, no green on the kept part, crisp edges. No text, no people.
```

### note-backonly (2026-12-13)

```text
Image 1 is a painted background. Repaint the same image WITHOUT the desk: the plastered wall continues down to a floor of pale stone near the bottom of the frame, the niche lamp, the shelf, the cloth, the arched window and the view of the town at dusk unchanged. Keep everything else exactly as in image 1: same framing, colours, light and painterly brushwork. Square, painted edge to edge. No object in the centre, no people, no text.
```

### note-light (2026-12-13)

```text
Image 1 is the full painted scene of this badge.

The object gives off light: a soft warm glow rising from the open pages of the book, gentle and intimate, with a few faint rays, strongest on the object and fading before the edges of the frame. Paint ONLY that light, as a separate light layer for compositing: soft volumetric glow and gentle rays in the same painterly brushwork as image 1, on a perfectly flat pure black #000000 background filling the whole canvas edge to edge (black means no light; the layer will be added over the scene). Do not paint the object, the scenery or any of their edges: light only. Same square framing as image 1, the light placed exactly on the object. No text, no people, no lens flare rings.
```
