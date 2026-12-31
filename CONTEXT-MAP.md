# Bible Strong Context Map

## Contexts

- [Study workspace](./apps/expo/CONTEXT.md) — Bible reading, study, offline resources, and user-owned study data across iOS, Android, the Web and the desktop app.
- [Desktop shell](./apps/desktop/CONTEXT.md) — runs the study workspace on macOS, Windows and Linux, and gives it the device its Offline copies need.
- [Resource delivery](./packages/resource-service/CONTEXT.md) — validates, publishes, imports, and serves versioned Bible resources.
- [Resource domain](./packages/resource-domain/CONTEXT.md) — owns shared resource schemas, identities, cursors, and pure invariants.
- [Resource catalog](./packages/resource-catalog/CONTEXT.md) — owns generated artifact catalogs and immutable publication metadata.
- [Resource authoring](./apps/resource-studio/CONTEXT.md) — acquires, transforms, validates, and packages Bible Strong resources.
- [Public site](./apps/site/CONTEXT.md) — exposes public Bible Strong pages and shared study content on the web.
- [Exploration world](./apps/world/CONTEXT.md) — presents Bible Strong resources through a joystick-driven illustrated world.
- [Application API](./apps/api/CONTEXT.md) — owns Firebase-backed server operations used by Bible Strong clients.
- [Bible reference parsing](./packages/bible-reference-parser/CONTEXT.md) — turns French and English Bible-reference text into canonical passage references.
- [Biblical map](./packages/biblical-map/CONTEXT.md) — draws the map of the places of the Bible for a web page, travelled with the fingers.
- [Entity cards](./packages/entity-cards/CONTEXT.md) — the collectible cards of the biblical characters: their catalog and the card in HTML and CSS.
- [Help guide](./packages/help-guide/CONTEXT.md) — what the app can do, one card a function, in the seven languages of the app.

- [Study assistant API contract](./packages/ai-contract/CONTEXT.md) — public requests and streamed responses for a separately hosted service.

## Relationships

- **Resource authoring → Resource delivery**: Resource Studio produces immutable publication bundles; the Resource service validates and activates them.
- **Resource delivery → Study workspace**: the service exposes online resources and downloadable Offline copies consumed by the Expo app.
- **Desktop shell → Study workspace**: the shell shows the web export built for desktop and stands in, through Rust commands, for the native modules of the Offline-copy pipeline (ADR-0107).
- **Desktop shell → Application API**: Google and Apple sign-in happen in the reader's browser, which hands the app a custom token from `createDesktopSignInToken`.
- **Resource domain → Resource delivery / Study workspace / Public site**: all use the same platform-neutral wire contracts and invariants.
- **Resource catalog → Resource delivery / Study workspace**: publisher and client consume the same versioned artifact catalog.
- **Bible reference parsing → Study workspace**: the parser recognizes inline references used for navigation and study links.
- **Biblical map → Public site / Study workspace**: the atlas and the application's map screen (in a DOM component) render the same map.
- **Entity cards → Public site / Study workspace**: the atlas and the application's Web draw the same card; the application's Skia card reads the same catalog model.
- **Help guide → Study workspace**: the application's guide shows its cards; the package knows nothing of the application's routes.
- **Bible reference parsing → Public site**: the site uses the same OSIS book identities in resource links.
- **Resource delivery → Public site**: the site renders indexable public resource pages on the server from the Resource API.
- **Application API → Study workspace / Public site**: Firebase functions provide account-adjacent and content-processing operations to both clients.
- **Exploration world → Bible Strong product**: the standalone experience introduces the six study-resource families without owning their publication data.

- **Study assistant → Resource delivery**: bounded read-only tools use the Resource API through a Worker service binding.
- **Study workspace → Study assistant**: authenticated clients consume the same Markdown stream contract on native and web; provider implementation is maintained in a separate private repository.

- **Exploration world → Curated game catalogue / Jev**: SQLite supplies bilingual game questions; Jev adjudicates non-exact written answers.
