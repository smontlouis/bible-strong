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

## Publication (pas encore faite)

1. `resources:publication:ebible-usfm-source dra upload --usfm <dossier>` puis `adopt --sha256 <empreinte>`.
2. Ajouter `DRA` à `config/ordinary-bible-publications.json` avec l’attribution « Douay-Rheims
   Bible, American Edition of 1899. Public domain. Text from eBible.org. »
3. Paroles de Jésus en rouge (ADR-0066) : faites, dans `workflows/words-of-jesus/data/dra.jsonl`
   (transfert depuis la KJV, l’ASV et la NKJV, 729 versets relus, puis comparaison avec la KJV à
   travers `bs-dra` pour Matthieu 17, Marc 9 et Jean 6, où les numéros diffèrent). `check` ne
   passe qu’une fois la source adoptée (étape 1).
4. Publication ordinaire, import Neon, chiffrement, catalogue, puis l’entrée de l’app
   (`bibleVersions.ts`, site) avec `canonId: 'catholic-73'` et `versificationId: 'bs-dra'`.
