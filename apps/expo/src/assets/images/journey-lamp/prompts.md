# Prompts de la lampe de la Série

## Images (codex-imagegen)

### Allumée (image maîtresse)

Références : grille de style du style Peint, puis la scène du badge « Persévérer ».

```text
The first attached image is a grid of character close-ups from one animated series. Use it only as a style reference for its painterly rendering. The second attached image is a painting from the same collection: an ancient clay oil lamp on a stone ledge in a dark stone room at night. Keep the same lamp (its shape, clay, spout and flame) and the same painterly brushwork, palette and warm light, but recompose it as described. Create one single new image, not a grid.

The moment: "Your word is a lamp to my feet" (Psalm 119:105). An ancient hand-shaped terracotta oil lamp of biblical times rests on a worn stone ledge in a small, dark stone niche at night. A tall, lively flame of warm gold and white rises from its spout and lights the clay and the stones around it with warm light.

Composition: a square frame that will be cropped into a circle and shown small, as an icon of about 90 points. The lamp is centred and large: it spans about 60% of the frame width, its body sits a little below the centre, and the flame rises at the centre of the frame, fully inside the central circle, with clear space above the flame tip. Strong simple silhouettes: the dark lamp body against the warm glow, the bright flame against the dark wall. The setting stays simple and calm, only a few large shapes: the back wall of the niche in deep warm browns and night blues, the ledge in the lower part. Nothing important near the corners, which will be cut away. Eye level, a slight three-quarter view, nothing in the foreground.

Rendering: match the references. Bold graphic shapes and visible brushwork, like the background paintings of the same series, not a realistic matte painting, not a 3D render. Light: one warm flame in a dark room at night, a soft round golden glow around the flame fading into dark warm shadows toward the edges. Atmospheric perspective gives depth.

This is the ancient world of the Bible: no modern objects. No people, no hands, no animals. No text, letters, inscriptions, logo, watermark or signature, no halo, no lens flare.
```

### En attente (à partir de l'image maîtresse)

```text
Image 1 is the master painting: an ancient clay oil lamp with a tall lively flame on a stone ledge in a dark stone niche at night. Repaint exactly the same image, pixel for pixel the same framing, lamp, ledge, wall, palette and painterly brushwork, changing only the flame and its light:

The flame is now small and low, about a third of its height in image 1, a modest flickering flame of soft orange and gold sitting just above the wick, still burning, waiting. Its light is weaker: a smaller, dimmer warm glow close around the flame and the spout; the top of the clay catches only a little warm light; the wall and the ledge fall into deeper night blues and dark browns than in image 1, but stay readable. The lamp, the ledge and the niche do not move or change shape.

No smoke. No people, no hands. No text, letters, inscriptions, logo, watermark or signature, no halo, no lens flare.
```

### Éteinte (à partir de l'image maîtresse)

```text
Image 1 is the master painting: an ancient clay oil lamp with a tall lively flame on a stone ledge in a dark stone niche at night. Repaint exactly the same image, pixel for pixel the same framing, lamp, ledge, wall and painterly brushwork, changing only the flame and the light:

The lamp has gone out. There is no flame: the wick at the tip of the spout is a small dark charred end, with a single thin wisp of pale grey smoke rising from it in a gentle curve, fading before the top of the frame. With no flame, the scene is lit only by a faint cool moonlight from the upper left: the clay, the ledge and the wall are in cool night blues and blue-greys, quiet and still, with soft readable shapes; no warm glow anywhere. The lamp, the ledge and the niche do not move or change shape.

No fire, no embers glowing, no people, no hands. No text, letters, inscriptions, logo, watermark or signature, no halo, no lens flare.
```

## Vidéos (MiniMax H3 sur fal)

Une vidéo par état, à partir de l'image de l'état (`states/lit.png`, `states/waiting.png`, `states/out.png`).
Ensuite on ne garde que 8 à 12 images à environ 10 images par seconde, là où la première et la dernière se ressemblent.

### Allumée (`states/lit.png`)

Static locked-off shot, the camera does not move at all. The flame of the ancient clay oil lamp burns tall and steady: it sways gently from side to side and flickers softly, always attached to the wick, its tip staying well below the top of the frame, with no sparks and no pieces of flame breaking off, and the warm golden glow on the clay and the stone wall breathes softly with it. Everything else stays perfectly still: the lamp, the ledge and the wall do not move. Seamless loop: the last frame matches the first frame exactly. Painterly animated-series style, same colours as the image. No smoke, no new objects, no people, no text.

### En attente (`states/waiting.png`)

Static locked-off shot, the camera does not move at all. The small low flame of the ancient clay oil lamp flickers quietly, as if in a faint draught: it dips, wavers and recovers, never going out and never growing tall, and its dim warm glow on the spout and the stones pulses gently with it. Everything else stays perfectly still: the lamp, the ledge and the wall do not move. Seamless loop: the last frame matches the first frame exactly. Painterly animated-series style, same colours as the image. No smoke, no new objects, no people, no text.

### Éteinte (`states/out.png`)

Static locked-off shot, the camera does not move at all. The lamp has gone out: a single thin wisp of pale grey smoke rises from the charred wick, curling slowly upward and fading before the top of the frame, rising continuously. The cool moonlit scene stays still and quiet: the lamp, the ledge and the wall do not move, the light does not change, no flame appears and no embers glow. Seamless loop: the last frame matches the first frame exactly. Painterly animated-series style, same colours as the image. No new objects, no people, no text.


_Allumée : 2e prise. La 1re (« tall and lively ») lançait des morceaux de flamme hors du cadre._
