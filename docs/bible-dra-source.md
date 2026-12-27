# Douay-Rheims (DRA)

Bible Strong réserve le code `DRA` à la *Douay-Rheims*, révision de Challoner dans l’édition
américaine de 1899, traduite de la Vulgate clémentine, en 73 livres. Elle accompagne les notes de
Challoner déjà publiées comme commentaire (`douay-rheims-notes`).

## Source et droits

- Archive : <https://ebible.org/Scriptures/engDRA_usfm.zip> (USFM, fichiers du 7 décembre 2026)
- Droits : domaine public.
- Empreintes des 73 fichiers : `apps/resource-studio/config/douay-rheims-source.json`

## Ce que la lecture donne

`yarn workspace @bible-strong/resource-studio resources:publication:ebible-usfm-source dra build --usfm <dossier>`
lit les 35 811 versets avec leurs paragraphes et lignes poétiques. Le fichier n’a ni titres ni
notes. Ses numéros Strong, un alignement automatique, sont laissés de côté comme pour la NCL.

La numérotation suit la Vulgate (Psaume 22 « The Lord ruleth me », titres des Psaumes au verset 1) :
c’est `bs-dra` (`packages/resource-domain/src/versification/bible-strong/bs-dra.vrs`), qui reprend
`bs-vul` et ne s’en écarte que dans douze chapitres, chacun vérifié sur le texte. Les ajouts
d’Esther et de Daniel et le Psaume 135.27 (reprise du verset 3) n’ont pas d’équivalent.

## Publication (faite le 17 décembre 2026)

- Source adoptée : `r2://bible-strong-resource-artifacts-prod/sources/e8cc199ba31da8b6110956130b491f3d5a934f7ab98445acba36dc36ee0b28b6/bible-dra.json`.
- Révision publiée `dra-76eeb5a1574881d508ad`, archive `revisions/39abfd32060c4503f3bddef20a5463f4c1682d3fba5e900dbe97caec01ccdb51/bibles/bible-dra.json.zip`,
  importée dans Neon, copie hors ligne chiffrée, catalogue servi par le Worker.
- Paroles de Jésus en rouge : `yarn resources:words-of-jesus check --version DRA` donne 0 drifted.
- Entrée de l’app (`bibleVersions.ts`, site) avec `canonId: 'catholic-73'` ; la numérotation
  `bs-dra` vient de `BIBLE_VERSIFICATIONS`. Les lecteurs la voient avec la version de
  l’app qui contient cette entrée.
