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

## Les histoires racontées (`audio/`)

Strobi lit les histoires (ADR-0137). La voix, la musique, les ambiances et les effets restent des
fichiers séparés : l’application les déclenche d’après les mots de la voix. Une même partition sert
donc à toutes les voix et à toutes les langues.

L’atelier vit dans les fichiers du projet (`reading-modes/audio/histoires`), hors du dépôt :

| Fichier | Contenu |
| --- | --- |
| `annotations/<langue>.txt` | par page, les intentions `[calm]` et les repères `{nom}` à poser dans le texte |
| `annotations/partitions.txt` | par histoire, `m:` musiques et `a:` lieux (`son de à [dB]`), `n:` bruits (`son repère [attente] [dB]`) |
| `annotations/sons-nouveaux.txt` | `son\|secondes\|nom\|demande`, les sons à fabriquer |
| `texts/`, `scores/` | ce qu’`annotate.py` en fait |
| `takes/<langue>/<histoire>.{flac,json}` | la voix telle que reçue, sans perte, et l’instant de chaque lettre |
| `voices/<langue>/<histoire>.{flac,mp3,json}` | la même avec de plus longs silences, faite par `pauses.py` |
| `voices/<langue>/<histoire>.heard.json` | ce que `hear.py` entend dans la voix, et quand |
| `live.json` | les langues dont la voix est faite à la demande (ADR-0138) : `{"de": {"voice": …}}`. Le service amène lui-même chaque page à −16,2 LUFS. Leurs textes annotés suffisent, sans `takes/` ni `voices/` |
| `raw/`, `sounds.json` | les sons tels que reçus, leur nom, leur demande, leurs bornes (`bounds`) s’il faut les couper, et de combien rabattre un choc qui écrase le reste (`clip`, en dB) |

Un repère collé devant un mot tombe sur lui ; collé après, dans le silence qui suit. Une pause
(`attente`) se pose à la fin d’une phrase, ou au moins à une virgule : ailleurs, la voix paraît coupée.

Le modèle `eleven_v4` lit bien, mais enchaîne vite. `pauses.py` allonge ses silences après une page
(1,3 s), une phrase (0,8 s) et une virgule (0,42 s). Il n’ajoute que du silence : une voix ralentie sonne
comme un robot. La voix est demandée sans compression (`pcm_48000`), et `build.py` l’encode une seule fois.

L’heure des lettres donnée par ElevenLabs peut s’écarter de sa propre voix de plus de deux secondes, et
la pause tombe alors au milieu d’un mot. `hear.py` réécoute donc chaque voix avec un modèle de
reconnaissance, `build.py` replace les mots là où ils s’entendent, met les pauses dans un vrai silence
et signale celles qui risquent de couper un mot. Le modèle est `nemo-fast-conformer-ctc` multilingue
(allemand, anglais, espagnol, français, italien ; ni portugais ni néerlandais), l’archive `sherpa-onnx-nemo-fast-conformer-ctc-be-de-en-es-fr-hr-it-pl-ru-uk-20k`
des versions `asr-models` de `k2-fsa/sherpa-onnx` ; il tourne sans carte graphique, en 8 s par histoire.

```bash
cd apps/resource-studio/workflows/kids-stories/audio
python3 annotate.py fr --source <atelier> --texts <texts>
python3 order.py fr <id de la voix> --source <atelier> > lot.json
node --env-file=<.env> make.mjs lot.json <dossier>     # payant : annoncer le prix d’abord
python3 pauses.py fr --source <atelier>                 # de takes/ à voices/
python3 hear.py --source <atelier> --model <dossier du modèle>
python3 build.py --source <atelier> --texts <texts> --out ../../../outputs/kids-stories/build/kids
python3 -m unittest test_audio
```

Une autre langue reprend les intentions et les repères du français. `carry.py` met les deux textes côte à
côte, par lots ; chaque lot reçoit pour réponse les pages de cette langue avec les mêmes intentions et les
mêmes repères, dans `<n>.<langue>.txt`. `check` refuse un mot changé ou un repère perdu, et range le reste :

```bash
python3 carry.py sheets de <dossier> --source <atelier> --texts <texts>
python3 carry.py check de <dossier> --source <atelier> --texts <texts>
```

`make.mjs` demande ffmpeg, `hear.py` numpy, ffmpeg et onnxruntime, `pauses.py` et `build.py` numpy et ffmpeg. `build.py` refuse une voix
dont le texte n’est plus celui de l’application, et un repère absent. Il se lance après `resources:kids-stories:build`, qui refait le dossier. `upload` met
ensuite les deux ensemble en ligne, `kids/catalog.json` et `kids/audio.json` en dernier.

| Clé | Cache | Contenu |
| --- | --- | --- |
| `kids/audio.json` | une heure | l’adresse des partitions, des voix et des mots courants |
| `kids/scores/<hash>.json` | un an, immuable | les partitions, et chaque son : fichier, durée, niveau |
| `kids/voices/<langue>/<hash>.json` | un an, immuable | par histoire : la voix, ses repères, ses pages, ses passages difficiles |
| `kids/words/<langue>/<hash>.json` | un an, immuable | par histoire : le début de chaque mot dit, en vingtièmes de seconde depuis le mot précédent ; demandé à la première écoute |
| `kids/moods/<langue>/<hash>.json` | un an, immuable | par histoire et par page : à partir de quel mot vaut chaque indication de jeu, que suit le visage de la conteuse ; demandé à la première écoute |
| `kids/scripts/<langue>/<hash>.json` | un an, immuable | ce que lit le service des voix à la demande : pages annotées, attentes, passages difficiles |
| `kids/files/l/<langue>/<histoire>.<hash>.mp3` | un an, immuable | une voix (128 kbit/s, mono) |
| `kids/files/s/<son>.<hash>.mp3` | un an, immuable | un son (112 kbit/s) |
| `kids/files/{l/<langue>,s}/low/…` | un an, immuable | les mêmes pour une connexion lente (48 kbit/s, mono, 24 kHz) |

Pour écrire une partition : ni chuchotement ni suspense, de la musique par moments seulement, deux
sons voisins bien différents, un lieu qu’on entend, un bruit humain seul dans une pause, de l’eau
seulement quand l’histoire est dedans ou dessus, et le fond de la mer plutôt que la plage.
