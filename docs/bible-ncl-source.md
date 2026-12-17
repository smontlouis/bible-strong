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

## Publication (pas encore faite)

1. `resources:publication:ebible-usfm-source ncl upload --usfm <dossier>` puis `adopt --sha256 <empreinte>`.
2. Ajouter `NCL` à `config/ordinary-bible-publications.json` avec l’attribution
   « Sainte Bible néo-Crampon Libre © 2022 Fraternité de Tibériade, CC BY-SA 4.0. Texte mis en
   forme par Bible Strong (introductions, renvois et numéros Strong retirés). »
3. Paroles de Jésus en rouge (ADR-0066) : faites, dans
   `workflows/words-of-jesus/data/ncl.jsonl` (transfert depuis BCC1923 puis LSG, NVS78P et DBY,
   75 versets relus). `check` ne passe qu’une fois la source adoptée (étape 1).
4. Publication ordinaire, import Neon, chiffrement, catalogue, puis l’entrée de l’app
   (`bibleVersions.ts`, site) avec `canonId: 'catholic-73'` et `versificationId: 'bs-ncl'`.
