# Introductions de chapitre

Les introductions de chapitre de Strobi, lues hors ligne avec une Bible installée (ADR-0122).
`documents/chapter-introductions.<langue>.jsonl` contient un document par chapitre (numérotation
`org`), au format `ChapterIntroductionDocument` de `@bible-strong/resource-domain`.

## D’où viennent les documents

Ce sont celles que le service de l’assistant stocke. Elles sont écrites dans le dépôt privé
`bible-strong-ai` par les tâches `chapter-intros` (français) et `chapter-intro-translations`
(anglais), puis importées dans le service. `scripts/local-models/export-chapter-intros.mjs` les
passe par le contrôle d’import du service et les écrit ici.

Une correction faite dans le service n’atteint les copies installées qu’à la publication suivante :
il faut exporter à nouveau, puis republier.

## Construire et publier

```bash
yarn workspace @bible-strong/resource-studio resources:publication:chapter-introductions database \
  --data "$PWD/apps/resource-studio/workflows/chapter-introductions/documents" \
  --output "$PWD/apps/resource-studio/outputs/chapter-introductions/chapter-introductions.sqlite"
yarn workspace @bible-strong/resource-studio resources:publication:chapter-introductions \
  --sqlite "$PWD/apps/resource-studio/outputs/chapter-introductions/chapter-introductions.sqlite" \
  --output-dir "$PWD/apps/resource-studio/outputs/chapter-introductions/bundle"
```

- La ressource n’existe que hors ligne : ni route d’API ni table Neon. L’app lit d’abord la copie
  installée, en ligne aussi ; sans copie (le web, un lecteur sans Bible), elle interroge
  l’assistant.
- La base est une table à rowid sur des pages de 16 Ko (environ 6 Mo installés pour 2 378
  documents) ; `PRAGMA page_size` sur la sortie doit répondre 16384.
- `resources:publication:dictionary sync-catalog --root <dossier>` l’inscrit au catalogue ; la suite
  suit le skill `resource-publication`, chiffrement compris.
