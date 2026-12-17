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
- les numéros Strong du fichier, un alignement automatique trop lâche pour être montré.

Marc 8.39 répète Marc 9.1, comme la Vulgate : le texte est gardé tel quel. La numérotation est
`bs-ncl` (`packages/resource-domain/src/versification/bible-strong/bs-ncl.vrs`).

## Publication (pas encore faite)

1. `resources:publication:ebible-usfm-source ncl upload --usfm <dossier>` puis `adopt --sha256 <empreinte>`.
2. Ajouter `NCL` à `config/ordinary-bible-publications.json` (51 Bibles) avec l’attribution
   « Sainte Bible néo-Crampon Libre © 2022 Fraternité de Tibériade, CC BY-SA 4.0. Texte mis en
   forme par Bible Strong (introductions, renvois et numéros Strong retirés). »
3. Paroles de Jésus en rouge (ADR-0066) : `resources:words-of-jesus transfer --version NCL --from BCC1923`,
   puis revue et `check`.
4. Publication ordinaire, import Neon, chiffrement, catalogue, puis l’entrée de l’app
   (`bibleVersions.ts`, site) avec `canonId: 'catholic-73'` et `versificationId: 'bs-ncl'`.
