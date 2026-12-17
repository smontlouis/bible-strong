# Introductions de livre

L’introduction d’un livre se lit avant son premier chapitre (ADR-0121). Elle dit :
- ce qu’est le livre ;
- qui l’a écrit, pour qui, quand et pourquoi, avec les différentes compréhensions là où elles
  existent ;
- son plan, ses thèmes ;
- les personnages, lieux et événements qui comptent ;
- une question pour méditer.

`documents/book-introductions.<langue>.jsonl` contient un document par livre, au format
`BookIntroductionDocument` de `@bible-strong/resource-domain`.

## D’où viennent les documents

Ils sont écrits à l’avance par un modèle local, dans le dépôt privé `bible-strong-ai` :
- le prompt et les vérifications sont dans `scripts/local-models/book-intro.mjs` ;
- la tâche `book-intros` écrit et vérifie les documents ;
- les candidats viennent de `book-intro-candidates.py`.

Le modèle lit les introductions de chapitre du livre. Il ne choisit les personnages, lieux et
événements de la Frise que parmi des listes qu’il ne peut pas compléter. Les dates qu’une lecture de
la prophétie est seule à donner ne lui sont jamais proposées. Chaque document est ensuite relu par le
contrôle de réponse de l’assistant.

Les documents anglais sont traduits des français et gardent les mêmes identifiants. On ne publie
qu’un ensemble complet : chaque livre dans chaque langue.

## Construire et publier

```bash
yarn workspace @bible-strong/resource-studio resources:publication:book-introductions database \
  --data "$PWD/apps/resource-studio/workflows/book-introductions/documents" \
  --output "$PWD/apps/resource-studio/outputs/book-introductions/book-introductions.sqlite"
yarn workspace @bible-strong/resource-studio resources:publication:book-introductions \
  --sqlite "$PWD/apps/resource-studio/outputs/book-introductions/book-introductions.sqlite" \
  --output-dir "$PWD/apps/resource-studio/outputs/book-introductions/bundle"
```

- `database` refuse un document que le domaine refuse, et un livre absent dans une des langues.
  `--languages fr` construit une seule langue, pour essayer.
- La révision est une empreinte du contenu.
- `resources:publication:dictionary sync-catalog --root <dossier>` inscrit le paquet au catalogue,
  à l’inventaire et aux identifiants requis ; `<dossier>` contient le paquet dans un sous-dossier
  `book-introductions`.
- La suite suit le skill `resource-publication`. Elle inclut le chiffrement : l’app de bureau
  n’installe que des copies chiffrées.

## Le texte et sa réception

`transmission/book-transmissions.<langue>.jsonl` donne, pour chacun des 66 livres, sa plus
ancienne copie connue et sa réception dans l’Église ancienne : Méliton, Origène, Eusèbe, le
fragment de Muratori, Laodicée, Athanase, Carthage (et Irénée pour les Évangiles), chacun avec le
statut du livre (`received`, `disputed`, `absent`, `read`). La publication joint chaque ligne à
son document (`transmission`) ; sans ce fichier, les documents partent sans.

Point de départ : le « Canon journey » d’andcross open library
(`cc0/pipelines/manuscripts/data/canon_journey.jsonl`, CC0). Les fiches ont été réécrites et
corrigées à la main : Josèphe retiré (il compte 22 livres sans les nommer), Origène retiré pour les
Douze Petits Prophètes (absents de la liste rapportée par Eusèbe), Esther « à lire » chez
Athanase, Papyrus 967 pour Esther, Papyrus 133 pour 1 Timothée, amulettes de Ketef Hinnom pour
les Nombres. La chaîne de transmission et les dates de rédaction de la source ne sont pas reprises :
la première était générique, les secondes sont déjà dans « Quand » avec leurs différentes lectures.
