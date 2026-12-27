# Histoires pour enfants (« Bible Strong Kids »)

Cet atelier prépare ce que la section « Bible Strong Kids » de l’application lit et garde hors ligne
(ADR-0133) : 386 histoires en 7 langues, 315 personnages, 2 073 pages peintes, le chemin et ses
animations. Il en fait des fichiers dont l’adresse contient l’empreinte, puis les met sur l’hôte
média public, comme les lectures du jour (ADR-0118).

```bash
yarn resources:kids-stories:build --media <kids-media> --texts <texts> --originals <originaux-pages.tsv>
yarn resources:kids-stories:upload --dry-run
yarn resources:kids-stories:upload       # fichiers immuables d’abord, catalogue en dernier
```

## Sources

Elles ne sont pas dans le dépôt. Elles vivent dans les fichiers du projet
(`reading-modes/bible-strong-kids`) et sur le Mac de l’opérateur :

- `kids-media/` : `catalogue.json` (structure : âges, pages, personnages, chemin), `people.json`
  (fiche de chacun dans le lexique), `previews.json` (ThumbHash) et les images `a`, `b`, `d`, `p`,
  `t`, `v` ;
- `texts/<langue>/*.txt` : les textes, un dossier par langue, tous dans le même format ;
- `originaux-pages.tsv` : `nom de la page<TAB>chemin`, vers les peintures en 1254 px dont on tire les
  pages et les couvertures. Sans lui, les WebP de `kids-media` servent d’originaux.

### Format des textes

Une ligne `# id` ouvre un bloc, puis une ligne par élément : `T:` titre, `D:` description, `W:`
avertissement avant la lecture, `P:` une page (ou un paragraphe de fiche), `Q:` question ou anecdote,
`N <personne>: mot | mot` les mots de la page qui nomment quelqu’un. `<sensible>…</sensible>`
entoure les phrases difficiles. L’espagnol, le portugais, l’allemand, l’italien et le néerlandais ont
été traduits en décembre 2026 (issue #664), sans relecture par une personne dont c’est la langue.

`build` refuse une histoire à laquelle il manque une page, un titre, une question ou une image, un nom
inconnu, et un bloc que personne ne lit. Les références prennent les noms de livres de
l’application (`apps/expo/i18n/locales/<langue>/translation_book.json`).

## Fichiers sur l’hôte média

| Clé | Cache | Contenu |
| --- | --- | --- |
| `kids/catalog.json` | une heure | le seul objet qui change : l’index et les textes courants |
| `kids/index/<hash>.json` | un an, immuable | structure, chemin, et chaque image : empreinte, poids, ThumbHash |
| `kids/titles/<langue>/<hash>.json` | un an, immuable | titres, références, avertissements, noms des personnages |
| `kids/stories/<langue>/<hash>.json` | un an, immuable | pages, questions, fiches des personnages |
| `kids/files/<nom>.<hash>.{avif,webp}` | un an, immuable | une image |
| `kids/share/<histoire>.<hash>.jpg` | un an, immuable | la couverture en JPEG, pour les images de partage du site |

Les pages (900 px, qualité 50), couvertures (420 px), portraits et décors sont en AVIF : à l’œil, rien
ne les distingue du WebP qui pesait le double. Le chemin (`b/`) et ses boucles (`a/`), dessinés
pendant le défilement, restent en WebP, plus rapide à décoder.

Le site public (`apps/site`, ADR-0134) lit les mêmes fichiers. Ses images de partage ne savent pas lire
l’AVIF : `build` fait donc aussi la couverture de chaque histoire en JPEG (640 px, qualité 80), sous
l’empreinte de la page peinte dont elle vient. L’index et l’application n’en savent rien.

Une nouvelle histoire, série ou personne demande une adresse sur le site : après la mise en ligne,
lancer `node scripts/kids-addresses.mjs` dans `apps/site`, qui ajoute les nouvelles sans toucher aux
anciennes.

Corriger un texte ou une image ne change que son fichier, l’index et le catalogue : un appareil qui
garde les histoires hors ligne ne télécharge que ce qui a changé.
