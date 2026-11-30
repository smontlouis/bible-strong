# « Avec Strobi » paintings

One painted scene per Strobi experience (`src/features/strobi-experiences/`), in the house style `bible-strong-peinture-v1` (`docs/design/painted-scenes.md`), Strobi in each frame. Cards crop them with `contentFit="cover"` and keep the faces in the upper part.

Generated on 2026-11-30 with `codex-imagegen edit`, the reference grid `~/Projects/bible-strong/portraits/decors/reference-grid.png` and Strobi's reference image, exported at 720 px, WebP quality 80 (`magick x.png -resize 720x720 -quality 80`). Masters and prompts stay local in `output/imagegen/avec-strobi-2026-11-30/arcane/` (ignored by git); the exact prompts are in `prompts.md` here. Files are named by the experience's id.

- `lectio-divina.webp`: a woman in a cream cardigan on a mossy garden wall at dawn, eyes closed, an open Bible on her knees, Strobi resting beside her (Lectio Divina).
- `pray-passage.webp`: a grey-haired man on a rooftop at dusk above a city, looking up, a Bible open on his lap (Prier avec un passage).
- `encouragement.webp`: a young man sitting on steps in the rain under a street lamp, turning to Strobi with a small smile (Encouragement).
- `compare-translations.webp`: a young woman with glasses and braids in a sunlit library, a finger on one of several open Bibles (Comparer les traductions).
- `debated-point.webp`: an old man and a woman arguing kindly over coffee and an open Bible at a café terrace (Un point débattu).
- `prepare-sermon.webp`: a man with a pen at a desk under a lamp, notes and an open Bible, tea beside him (Préparer une prédication).
- `lead-group.webp`: a small group in a garden under string lights, a woman with a head wrap leading, Bibles open (Animer un groupe).
- `tell-children.webp`: a grandmother reading Noah's story to two children in a blanket tent, the ark's shadow on the cloth (Raconter à des enfants).

All are decorative (empty alt): the card's title says what it is.
