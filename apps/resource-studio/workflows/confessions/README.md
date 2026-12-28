# « Une foi, des traditions »

Met sur l’hôte média public les textes que l’application lit et garde hors ligne (ADR-0130) : un
fichier par langue, dont l’adresse contient l’empreinte, et un catalogue qui dit lequel est courant.

```bash
yarn resources:confessions:upload --dry-run
yarn resources:confessions:upload       # fichiers immuables d’abord, catalogue en dernier
```

La source est `apps/expo/src/features/confessions/content/confessions.<langue>.json`, exportée du
travail éditorial : ne pas la corriger à la main. Rien n’est supprimé de l’hôte média.

Pour essayer avant la mise en ligne : lancer `--dry-run`, servir
`apps/resource-studio/outputs/confessions/build/confessions` (avec CORS) et donner son adresse à
`EXPO_PUBLIC_CONFESSIONS_MEDIA_URL`.
