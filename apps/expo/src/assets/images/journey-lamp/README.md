# Lampe de la Série

Les trois états de la lampe en tête de l'onglet « Série » de Mon parcours : `lamp-lit.webp` (allumée), `lamp-waiting.webp` (en attente) et `lamp-out.webp` (éteinte).

Chaque fichier est une planche de 8 images carrées de 264 px, côte à côte (88 pt en 3x). `LampSprite` la joue en boucle à 10 images par seconde dans un rond avec un liseré, et garde la première image quand « Réduire les animations » est activé et sur le Web.

## Fabrication (13 décembre 2026)

1. Image peinte (`bible-strong-peinture-v1`) avec `codex-imagegen` : la lampe du badge « Persévérer » dans une niche de pierre la nuit, puis les deux autres états repeints à partir d'elle avec le même cadrage.
2. Une vidéo de 5 s par état avec MiniMax H3 sur fal (`minimax/h3/image-to-video`, 768P, image de l'état en première et en dernière image, caméra fixe). La piste son ajoutée par MiniMax est retirée.
3. Dans chaque vidéo, 8 images à 10 images/s, choisies là où la fin retombe sur le début ; un fondu de 2 ou 3 images lisse la jointure.

Les prompts exacts sont dans `prompts.md`. Les images sources, les vidéos, les requêtes et les scripts sont hors du dépôt, dans `output/imagegen/journey-lamp-2026-12-13/` du worktree journey-proto.
