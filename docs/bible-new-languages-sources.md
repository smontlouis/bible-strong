# Bibles en portugais, espagnol, allemand, italien et néerlandais (issue #663)

Toutes les sources viennent des archives USFM d'eBible.org
(`https://ebible.org/Scriptures/<id>_usfm.zip`). Elles se lisent avec
`yarn workspace @bible-strong/resource-studio resources:publication:ebible-usfm-source <nom> build --usfm <dossier>`,
comme la NCL et la DRA (`docs/bible-ncl-source.md`). Les empreintes de chaque livre sont dans
`apps/resource-studio/config/<bible>-source.json`, et ce que chaque texte contient est décrit dans
`apps/resource-studio/src/ebibleBibles.ts`.

## Revue des licences (20 décembre 2026)

La licence a été lue dans le `copr.htm` de chaque archive, et pas seulement dans
`translations.csv`.

| Langue | eBible | Bible | Licence | Décision |
| --- | --- | --- | --- | --- |
| de | `deu1912` | Luther 1912 | Domaine public | Vague 1 (`LUTH1912`) |
| de | `deuelo` | Elberfelder 1905 | Domaine public | Vague 2 |
| de | `deutkw` | Textbibel (Kautzsch/Weizsäcker) | Domaine public | Vague 2 |
| de | `deu1951` | Schlachter 1951 | CC BY 4.0 | Vague 2 |
| de | `deuelbbk` | ELBBK | CC BY-NC-ND | Gardée à la demande de Stéphane, texte inchangé |
| es | `spaRV1909` | Reina-Valera 1909 | Domaine public | Vague 1 (`RV1909`) |
| es | `spabes` | Biblia en Español Sencillo | Domaine public | Vague 2 |
| es | `spablm`, `spabll` | Biblias libres (brouillons) | Domaine public | Vague 2, signalées comme brouillons |
| es | `spaonbv` | Biblica Open NBV | CC BY-SA 4.0 | Vague 3 (lecteur à adapter) |
| es | `spapddpt` | Palabra de Dios para ti | CC BY 4.0 | Vague 3 (lecteur à adapter) |
| es | `spavbl` | Spanish Free Bible Version | CC BY-SA | Vague 3 (lecteur à adapter) |
| es | `sparvg` | Reina-Valera Gómez | Sans modification, sans but lucratif | Gardée à la demande de Stéphane, texte inchangé |
| es | `spav1602p` | Valera 1602 Purificada | Sans modification, sans but lucratif | Gardée à la demande de Stéphane, texte inchangé |
| it | `ita1927` | Riveduta 1927 | Domaine public | Vague 1 (`RIV1927`) |
| it | `ita1885` | Diodati 1885 | Domaine public | Vague 2 (4 livres à adapter) |
| it | `itafb` | Italian Freedom Bible (brouillon) | Domaine public | Vague 2 |
| nl | `nld` | Statenvertaling 1917 | Domaine public | Vague 1 (`SV1917`) |
| nl | `nldovp` | OpenWoord | Domaine public | Vague 2 |
| nl | `nldov` | OpenVertaling | Domaine public | Vague 3 (lecteur à adapter) |
| nl | `nldnbg` | NBG 1951 | GFDL posée par un tiers sur le texte de la NBG | Gardée à la demande de Stéphane, à surveiller |
| pt | `porbr2018` | Bíblia Livre | CC BY 3.0 BR | Vague 1 (`BLIVRE`) |
| pt | `porbrbsl` | Bíblia Portuguesa Mundial (brouillon) | Domaine public | Vague 2 |
| pt | `poronbv` | Biblica Open NBV | CC BY-SA 4.0 | Vague 3 (lecteur à adapter) |
| fr | `frasbl` | Sainte Bible libre pour le monde (brouillon) | Domaine public | Vague 2 |
| en | `engylt`, `engBBE`, `enggnv`, `engmsb`, `engwebu`, `engwmb` | YLT, BBE, Geneva 1599, MSB, WEB Updated, WMB | Domaine public | Vague 2 |
| en | `englsv` | Literal Standard Version | CC BY-SA | Vague 2 |
| en | `engfbv`, `engULB`, `eng-t4t`, `engojb` | FBV, ULB, T4T, OJB | CC BY-SA / CC BY | Vague 3 (lecteur à adapter) |

Le 20 décembre 2026, Stéphane a décidé de garder les quatre textes à la licence restrictive ou
douteuse. Ils seront publiés mot pour mot. Seuls la mise en forme et le rouge des paroles de Jésus
y seront ajoutés.

## Vague 1

| Code | Source | Attribution | Numérotation |
| --- | --- | --- | --- |
| `LUTH1912` | `deu1912`, fichiers du 29 décembre 2025 | Gemeinfrei | `bs-kjv` |
| `RIV1927` | `ita1927` | Pubblico dominio | `bs-kjv` |
| `SV1917` | `nld` | Publiek domein | `bs-kjv` |
| `BLIVRE` | `porbr2018` | © 2018 Diego Santos, Mario Sérgio e Marco Teles, CC BY 3.0 BR | `bs-kjv` |
| `RV1909` | `spaRV1909`, fichiers du 10 août 2015 | Dominio público | `bs-rv1909` |

Ce que la lecture change :

- eBible a renuméroté Luther, la Riveduta et la Statenvertaling comme la KJV, en écrivant leur
  propre numéro dans le texte (« [3:19] », « (G13-1) », « (51:2) »). Ces numéros sont retirés
  (`originalVerseNumbers` : 357, 6 et 1 397).
- La Reina-Valera 1909 est placée dans les cases de la KJV, mais garde la numérotation espagnole
  à douze endroits. Les 18 cases vides en fin de chapitre sont retirées
  (`dropTrailingEmptyVerses`), et la numérotation `bs-rv1909` décrit le reste
  (`packages/resource-domain/src/versification/bible-strong/bs-rv1909.vrs`).
- Le fichier de la Bíblia Livre n'a pas Marc 5:19 (le verset 18 est suivi du 20). Le texte est
  gardé tel quel, et Actes 28:29 reste vide comme dans le fichier.
- Les numéros Strong de Luther 1912 et de la Reina-Valera, un alignement automatique, sont laissés
  de côté comme pour la NCL.

Paroles de Jésus : `apps/resource-studio/workflows/words-of-jesus/data/<bible>.jsonl`. Environ
1 240 versets ont été transférés automatiquement depuis la KJV et les NASB (versets entièrement
rouges, sans narration), et environ 800 versets par Bible ont été relus. Les cas litigieux suivent
la NCL et la DRA : les paroles de Jésus citées par quelqu'un d'autre ne sont pas en rouge (Jean
8:22, Luc 22:61…), ni Apocalypse 1:8. `check` donne 0 verset décalé pour les cinq Bibles.

## Publication (à faire depuis le Mac, wrangler connecté)

Pour chaque Bible (`luth1912`, `riv1927`, `sv1917`, `blivre`, `rv1909`) :

1. Télécharger et décompresser l'archive, puis vérifier les empreintes avec `build --usfm <dossier>`.
2. `upload --usfm <dossier>`, puis `adopt --sha256 <hex>` : la source est ajoutée à
   `config/ordinary-bible-sources.json`.
3. Ajouter la Bible à `config/ordinary-bible-publications.json` (langue, attribution ci-dessus,
   `publicOnline: true`), puis lancer `yarn resources:words-of-jesus check --version <V>`.
4. Publier la révision, l'importer dans Neon, chiffrer la copie hors ligne et mettre à jour le
   catalogue (skill `resource-publication`, publication différentielle).
5. Ajouter les entrées du site (`apps/site/features/bible/bibleVersions.ts`) une fois le catalogue
   à jour, puis vider les caches (skill `cache-invalidation`).
