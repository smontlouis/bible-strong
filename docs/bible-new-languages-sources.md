# Bibles en portugais, espagnol, allemand, italien, néerlandais, français et anglais (issue #663)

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
| de | `deuelo` | Elberfelder 1905 | Domaine public | Vagues 2 et 3 (`ELB1905`) |
| de | `deutkw` | Textbibel (Kautzsch/Weizsäcker) | Domaine public | Vagues 2 et 3 (`TKW1906`) |
| de | `deu1951` | Schlachter 1951 | CC BY 4.0 | Vagues 2 et 3 (`SCH1951`) |
| de | `deuelbbk` | ELBBK | CC BY-NC-ND | Vagues 2 et 3 (`ELBBK`) ; texte inchangé |
| es | `spaRV1909` | Reina-Valera 1909 | Domaine public | Vague 1 (`RV1909`) |
| es | `spabes` | Biblia en Español Sencillo | Domaine public | Vagues 2 et 3 (`BES`) |
| es | `spablm`, `spabll` | Biblias libres (brouillons) | Domaine public | Vagues 2 et 3 (`SBLM`, `SBLL`) ; brouillon |
| es | `spaonbv` | Biblica Open NBV | CC BY-SA 4.0 | Vagues 2 et 3 (`NBVES`) |
| es | `spapddpt` | Palabra de Dios para ti | CC BY 4.0 | Vagues 2 et 3 (`PDPT`) |
| es | `spavbl` | Versión Biblia Libre | CC BY-SA 4.0 | Vagues 2 et 3 (`VBL`) |
| es | `sparvg` | Reina-Valera Gómez | Sans modification, sans but lucratif | Vagues 2 et 3 (`RVG`) ; texte inchangé |
| es | `spav1602p` | Valera 1602 Purificada | Sans modification, sans but lucratif | Vagues 2 et 3 (`V1602P`) ; texte inchangé |
| it | `ita1927` | Riveduta 1927 | Domaine public | Vague 1 (`RIV1927`) |
| it | `ita1885` | Diodati 1885 | Domaine public | Vagues 2 et 3 (`DIO1885`) |
| it | `itafb` | Bibbia della libertà italiana (brouillon) | Domaine public | Vagues 2 et 3 (`IFB`) ; brouillon |
| nl | `nld` | Statenvertaling 1917 | Domaine public | Vague 1 (`SV1917`) |
| nl | `nldovp` | OpenWoord | Domaine public | Vagues 2 et 3 (`OPW`) |
| nl | `nldov` | OpenVertaling | CC0 1.0 | Vagues 2 et 3 (`OPV`) |
| nl | `nldnbg` | NBG 1951 | GFDL posée par un tiers sur le texte de la NBG | Vagues 2 et 3 (`NBG51`) ; à surveiller |
| pt | `porbr2018` | Bíblia Livre | CC BY 3.0 BR | Vague 1 (`BLIVRE`) |
| pt | `porbrbsl` | Bíblia Portuguesa Mundial (brouillon) | Domaine public | Vagues 2 et 3 (`BPM`) ; brouillon |
| pt | `poronbv` | Biblica Open NBV | CC BY-SA 4.0 | Vagues 2 et 3 (`NBVPT`) |
| fr | `frasbl` | Sainte Bible libre pour le monde (brouillon) | Domaine public | Vagues 2 et 3 (`SBLF`) ; brouillon |
| en | `engylt`, `engBBE`, `enggnv`, `engmsb`, `engwebu`, `engwmb` | YLT, BBE, Geneva 1599, MSB, WEB Updated, WMB | Domaine public | Vagues 2 et 3 (`YLT`, `BBE`, `GNV`, `MSB`, `WEBU`, `WMB`) |
| en | `englsv` | Literal Standard Version | CC BY-SA | Vagues 2 et 3 (`LSV`) |
| en | `engfbv`, `engULB`, `eng-t4t`, `engojb` | FBV, ULB, T4T, OJB | CC BY-SA / CC BY | Vagues 2 et 3 (`FBV`, `ULB`, `T4T`, `OJB`) |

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

## Vagues 2 et 3

Les 31 autres textes de la revue, lus le 20 décembre 2026. Chaque archive est décrite dans
`apps/resource-studio/config/<bible>-source.json`.

| Code | Source | Licence | Numérotation | Paroles de Jésus |
| --- | --- | --- | --- | --- |
| `ELB1905` | `deuelo`, fichiers du 12 Dec 2025 | public domain | `bs-kjv` | jeu de données Bible Strong |
| `SCH1951` | `deu1951`, fichiers du 12 Dec 2025 | © 1951 Genfer Bibelgesellschaft, CC BY 4.0 | `bs-kjv` | jeu de données Bible Strong |
| `TKW1906` | `deutkw`, fichiers du 12 Dec 2025 | public domain | `bs-tkw1906` | jeu de données Bible Strong |
| `ELBBK` | `deuelbbk`, fichiers du 24 Oct 2023 | © 2019 Verbreitung des christlichen Glaubens e.V., CC BY-NC-ND 4.0 | `bs-elbbk` | balises `wj` de l’éditeur |
| `BES` | `spabes`, fichiers du 7 Dec 2026 | public domain | `bs-kjv` | jeu de données Bible Strong |
| `SBLM` | `spablm`, fichiers du 7 Dec 2026 | public domain, draft | `bs-web` | balises `wj` de l’éditeur |
| `SBLL` | `spabll`, fichiers du 7 Dec 2026 | public domain, draft | `bs-web` | balises `wj` de l’éditeur |
| `RVG` | `sparvg`, fichiers du 7 Dec 2026 | © 2004, 2010, 2023 Humberto Gómez Caballero, copy unchanged and without profit | `bs-kjv` | balises `wj` de l’éditeur |
| `V1602P` | `spav1602p`, fichiers du 7 Dec 2026 | © 2007, 2019, 2024 Iglesia Bautista Bíblica de la Gracia, copy unchanged and without profit | `bs-v1602p` | balises `wj` de l’éditeur |
| `VBL` | `spavbl`, fichiers du 7 Dec 2026 | © 2025 Jonathan Gallagher, CC BY-SA 4.0 | `bs-kjv` | jeu de données Bible Strong |
| `NBVES` | `spaonbv`, fichiers du 21 May 2025 | © 2008 Biblica, Inc., CC BY-SA 4.0 | `bs-nbves` | balises `wj` de l’éditeur |
| `PDPT` | `spapddpt`, fichiers du 7 Dec 2026 | © 2020 Asociación Bíblica Latinoamericana, CC BY 4.0 | `bs-pdpt` | balises `wj` de l’éditeur |
| `DIO1885` | `ita1885`, fichiers du 3 May 2025 | public domain | `bs-dio1885` | jeu de données Bible Strong |
| `IFB` | `itafb`, fichiers du 14 Dec 2026 | public domain (CC0), draft | `bs-web` | balises `wj` de l’éditeur |
| `OPW` | `nldovp`, fichiers du 16 Dec 2026 | public domain | `bs-opw` | jeu de données Bible Strong |
| `OPV` | `nldov`, fichiers du 16 Dec 2026 | CC0 1.0 | `bs-opv` | jeu de données Bible Strong |
| `NBG51` | `nldnbg`, fichiers du 7 Dec 2026 | © 2024 Jantinus Daling, GNU FDL | `bs-nbg51` | jeu de données Bible Strong |
| `BPM` | `porbrbsl`, fichiers du 13 Oct 2026 | public domain, draft | `bs-web` | balises `wj` de l’éditeur |
| `NBVPT` | `poronbv`, fichiers du 20 May 2025 | © 2007, 2010 Biblica, Inc., CC BY-SA 4.0 | `bs-nbvpt` | jeu de données Bible Strong |
| `SBLF` | `frasbl`, fichiers du 7 Dec 2026 | public domain, draft | `bs-web` | balises `wj` de l’éditeur |
| `YLT` | `engylt`, fichiers du 12 Dec 2025 | public domain | `bs-kjv` | jeu de données Bible Strong |
| `BBE` | `engBBE`, fichiers du 30 Aug 2018 | public domain | `bs-kjv` | jeu de données Bible Strong |
| `GNV` | `enggnv`, fichiers du 12 Dec 2025 | public domain | `bs-gnv` | jeu de données Bible Strong |
| `MSB` | `engmsb`, fichiers du 7 Dec 2026 | public domain | `bs-kjv` | jeu de données Bible Strong |
| `WEBU` | `engwebu`, fichiers du 19 Dec 2026 | public domain | `bs-web` | balises `wj` de l’éditeur |
| `WMB` | `engwmb`, fichiers du 18 Dec 2026 | public domain | `bs-web` | balises `wj` de l’éditeur |
| `LSV` | `englsv`, fichiers du 7 Dec 2026 | © 2020 Covenant Press, CC BY-SA 4.0 | `bs-eng` | jeu de données Bible Strong |
| `ULB` | `engULB`, fichiers du 12 Dec 2025 | © 2017 Door43 World Missions Community, CC BY-SA 4.0 | `bs-ulb` | jeu de données Bible Strong |
| `FBV` | `engfbv`, fichiers du 7 Dec 2026 | © 2018 Jonathan Gallagher, CC BY-SA 4.0 | `bs-eng` | jeu de données Bible Strong |
| `T4T` | `eng-t4t`, fichiers du 7 Dec 2026 | © Ellis W. Deibler Jr., CC BY-SA 4.0 | `bs-t4t` | jeu de données Bible Strong |
| `OJB` | `engojb`, fichiers du 6 Jan 2026 | © 2002-2011, 2021, 2024 Artists for Israel International, CC BY 4.0 | `bs-ojb` | jeu de données Bible Strong |

Ce que la lecture change :

- Le lecteur USFM accepte les marqueurs que ces archives emploient : marqueurs imbriqués (`\+nd`,
  `\+wj`), `\xt` et `\wj` dans les notes, `\vp` (numéro publié, ignoré), `\sup`, `\ord`,
  `\qac`, `\bdit`, `\qr`, `\pm`, `\pr`, `\li3`, `\lh`, `\lf`, et `\cd` (lu comme un titre de
  section).
- Trois options nouvelles, chacune comptée dans le rapport : `lenientRedLetters` (RVG, V1602P,
  IFB : une balise `wj` en trop est ignorée et le rouge resté ouvert est fermé à `\c`),
  `emptyNotes` (T4T, OJB : les notes vides sont retirées) et `trailingHeadingsAsText` (NBVES,
  PDPT, T4T : un titre placé après le dernier verset d'un livre, comme « Al director del coro » à
  la fin d'Habacuc, devient le texte de ce verset).
- Les versets regroupés (`\v 12-14`) sont gardés sur leur premier numéro (`groupedVerses`).

Numérotation : 17 textes suivent une versification connue (`bs-kjv`, `bs-web`, `bs-eng`). Les 14
autres ont leur propre table dans `packages/resource-domain/src/versification/bible-strong/`.
Pour les textes renumérotés par eBible, la table vient d'un alignement de similarité avec une
Bible de même langue déjà numérotée (Statenvertaling pour le néerlandais, Elberfelder 1905 pour
l'allemand, Riveduta pour l'italien, Bíblia Livre pour le portugais, KJV pour l'anglais). Pour les
textes à versets regroupés (ULB, NBVES, PDPT, T4T, V1602P), elle vient des groupes eux-mêmes. Deux
corrections à la main : `PSA 18:1 = PSA 18:1-3` dans `bs-dio1885`, et 3 Jean 1:14-15 dans
`bs-nbves`. `versification.node-test.ts` vérifie l'aller-retour et la couverture de chaque table.

Paroles de Jésus : les 12 Bibles dont l'éditeur marque `\wj` gardent son marquage. Les 19 autres
ont un jeu de données (`apps/resource-studio/workflows/words-of-jesus/data/<bible>.jsonl`),
transféré depuis une Bible de même langue (LUTH1912, RV1909, RIV1927, SV1917, BLIVRE, KJV), puis
relu verset par verset. Mêmes règles que la vague 1 : pas de rouge quand quelqu'un d'autre cite
Jésus, ni pour Apocalypse 1:8 ; Apocalypse 1:11, les paraboles et l'ouverture des lettres
d'Apocalypse 2 et 3 sont en rouge. `check` donne 0 verset décalé et `audit` 0 manque, 0 doute,
0 frontière pour les 19.

Dans les listes, l'application affiche une ligne courte : le titulaire des droits et la licence, ou
« Domaine public » (`getVersionCreditLine`), avec « brouillon » pour SBLM, SBLL, IFB, BPM et SBLF.
Le reste est dans la fiche de la version, bloc « Droits et source » (`rights` dans
`bibleVersions.ts`) : lien vers la licence, éditeur, source, mention imposée par l'éditeur
(Biblica), et le rouge ajouté par Bible Strong pour les textes sous CC BY, CC BY-SA ou GFDL.

## Publication (faite le 20 décembre 2026)

Les 36 Bibles sont publiées : sources adoptées dans `config/ordinary-bible-sources.json`, archives
sur R2, révisions actives dans Neon, copies hors ligne chiffrées, catalogue de 163 entrées servi par
le Worker. `yarn resources:words-of-jesus check` donne 0 verset décalé pour les 24 Bibles à jeu de
données ; les 12 autres gardent le marquage de leur éditeur. Le site les affiche une fois la branche
fusionnée, et les lecteurs les voient avec la version de l’app qui contient leurs entrées.

| Code | Révision | Archive (`revisions/<sha256>/…`) |
| --- | --- | --- |
| `LUTH1912` | `luth1912-9f903c6ac8f6befae080` | `0dde0c97470f0d40…` |
| `RIV1927` | `riv1927-ca37353f0b019c14c5b4` | `9e737aa729d5c075…` |
| `SV1917` | `sv1917-5eb2012dcf70ea5fe17c` | `51f8db83e55ab1b8…` |
| `BLIVRE` | `blivre-b39356b1cc1bbe509d59` | `0793b15434a8d139…` |
| `RV1909` | `rv1909-b7f03234fb0e5da63ca3` | `cfe31ce0a5b3c3d5…` |
| `ELB1905` | `elb1905-5e1148151c4562357cbf` | `ca416cec65117f7f…` |
| `SCH1951` | `sch1951-c0227de31fd75225be43` | `513090baca8f3ebb…` |
| `TKW1906` | `tkw1906-d2ae729e71bfc2141673` | `b65856f7f8e44f28…` |
| `ELBBK` | `elbbk-529e2e826975624bfd0a` | `5fb6fad557e0c7b3…` |
| `BES` | `bes-500b30646fcaece3d9e9` | `fbc1c2a0bc4e92ab…` |
| `SBLM` | `sblm-4e07ce06d121a8e40be4` | `982a24769ba28157…` |
| `SBLL` | `sbll-3334c24dcb362db14c45` | `59aaff30f9952125…` |
| `RVG` | `rvg-b0279dbab8f643406a3b` | `ba3c6e3275e19317…` |
| `V1602P` | `v1602p-0bea2f7de6318aaa4c22` | `0d0a3e0a722b2b26…` |
| `VBL` | `vbl-9f688d8947bdf2729e58` | `1ded64f869cdfbed…` |
| `NBVES` | `nbves-f6138bdac52fc9cfb6f8` | `d960bd9cd5fee384…` |
| `PDPT` | `pdpt-92203b247164c196fc3d` | `e38140342a3157fc…` |
| `DIO1885` | `dio1885-68db32e0a44a1d471600` | `0743f4fc4b56ad5b…` |
| `IFB` | `ifb-9b25fd8235c99cc0d2c5` | `43399b691cd65b4c…` |
| `OPW` | `opw-951d05ddcdbaa659880e` | `da6fb6b8348b3190…` |
| `OPV` | `opv-7b4e647c181de12ab58f` | `5474831b9753d5e8…` |
| `NBG51` | `nbg51-9e63800b6d85c80f8824` | `29796eec894b776a…` |
| `BPM` | `bpm-1f7a54d9c4617b66e72f` | `2cfede12224c2c96…` |
| `NBVPT` | `nbvpt-5f1ad2b65aa128316397` | `dbe5c312309de2ae…` |
| `SBLF` | `sblf-b4209888378ffd9be286` | `d22286cf2add7e9a…` |
| `YLT` | `ylt-7648387cf5a8dbe4007b` | `7a125c74a9611eab…` |
| `BBE` | `bbe-45f55ac15f73f71adbbd` | `d316c53094a5495b…` |
| `GNV` | `gnv-ab012ca5f1498f5decb3` | `b4e5e7e51622ec8b…` |
| `MSB` | `msb-f4844a0d50815eb03aca` | `895033c2308a75ec…` |
| `WEBU` | `webu-6eef2e78d3a5e0e448fc` | `5c448cbcc2e78336…` |
| `WMB` | `wmb-ec33ca0664ed5cb5feee` | `68a5ab3139608523…` |
| `LSV` | `lsv-4c8831e0584aac57a608` | `e598a0d7fe3bd6bc…` |
| `ULB` | `ulb-8c7a29cd7cb70850bc86` | `f0e67734fd81f581…` |
| `FBV` | `fbv-583674f517f5f641a88f` | `4e17bec5c14b4016…` |
| `T4T` | `t4t-9f4e2944a0826fe28bf4` | `16f8e2d87e7871dd…` |
| `OJB` | `ojb-e6af938ef4ce39933fff` | `e61728c8568f36da…` |

`catalog-patch` et `adopt` (`resources:publication:r2`) ne cherchent les paquets qu’à un niveau sous
chaque `--bundles` : quand chaque Bible est construite dans son propre dossier, il faut passer un
`--bundles` par dossier.
