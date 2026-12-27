# Sainte Bible néo-Crampon Libre (NCL)

Bible Strong réserve le code `NCL` à la *Sainte Bible néo-Crampon Libre* (2022), une
modernisation de la traduction catholique de Crampon, en 73 livres.

## Source et droits

- Archive : <https://ebible.org/Scriptures/francl_usfm.zip> (USFM, fichiers du 7 décembre 2026)
- Droits : © 2022 Fraternité de Tibériade, licence CC BY-SA 4.0. Toute copie cite la source, dit
  ce qui a été changé et reste sous la même licence.
- Empreintes des 73 fichiers : `apps/resource-studio/config/neo-crampon-libre-source.json`

## Ce que la lecture change

`yarn workspace @bible-strong/resource-studio resources:publication:ebible-usfm-source ncl build --usfm <dossier>`
lit les 35 530 versets avec leurs paragraphes, lignes poétiques, titres, résumés de chapitre de
Crampon, passages parallèles et notes. Sont laissés de côté, à signaler dans l’attribution :

- les introductions de livres (`\ip`) et le prologue du Siracide, que la numérotation ne peut placer ;
- les 22 notes posées sur des titres (les titres ne portent pas de notes) ;
- les lettres acrostiches (`\qa`), imprimées au milieu des versets ;
- les numéros de versets de la Vulgate (`\va`) et les renvois ;
- les numéros Strong du fichier, un alignement automatique trop lâche pour être montré ;
- les cinq renvois « *** Voir… *** » d’Esther vers ses fragments grecs.

Les lignes de l’éditeur placées entre deux versets (résumés de Crampon comme « 2. Chap, 19, 30 —
20, 34. Parabole des ouvriers… », titres des fragments grecs d’Esther, recueils des Proverbes, notes
de Daniel 3) deviennent des titres du verset suivant au lieu d’être collées au texte.

Marc 8.39 répète Marc 9.1, comme la Vulgate : le texte est gardé tel quel. Matthieu 17.14
réunit 17.14-15 comme la Vulgate (17.15-25 = 17.16-26). La numérotation est
`bs-ncl` (`packages/resource-domain/src/versification/bible-strong/bs-ncl.vrs`).

## Publication (faite le 17 décembre 2026)

- Source adoptée : `r2://bible-strong-resource-artifacts-prod/sources/40e4305f7503e48fe69fef5d3c975d296602831720e92fdc624c9647f0f83282/bible-ncl.json`.
- Révision publiée `ncl-c477e5b40f4bb3a314e1`, archive `revisions/3bda7c1a2ad18d912c69c0ee3a05777a4f3b157213a8d9ce6d96b0d21cdb2601/bibles/bible-ncl.json.zip`,
  importée dans Neon, copie hors ligne chiffrée, catalogue servi par le Worker.
- Paroles de Jésus en rouge : `yarn resources:words-of-jesus check --version NCL` donne 0 drifted.
- Entrée de l’app (`bibleVersions.ts`, site) avec `canonId: 'catholic-73'` ; la numérotation
  `bs-ncl` vient de `BIBLE_VERSIFICATIONS`. Les lecteurs la voient avec la version de
  l’app qui contient cette entrée.
