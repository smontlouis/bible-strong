# Bible Strong Monorepo

This repository is the shared Yarn workspace for Bible Strong products and supporting packages.

## Read context first

1. Read `CONTEXT-MAP.md`.
2. Read the `CONTEXT.md` belonging to every app or package in scope.
3. Read relevant system ADRs under `docs/adr/` and any local ADRs next to the affected context.

`CONTEXT.md` files are glossaries. Keep implementation details in normal documentation or ADRs.

Before designing or restyling a public page, a video or a share image, read `design-system/project/README.md` and take every value from `design-system/project/tokens.json`. Before designing or restyling an app screen, read the chapter « The app » of the same README and build with its shared surface pieces.

Every interaction is designed with its motion, from the start and not as a finish: use the `animate-expo` skill for the app and `emil-design-eng` for the site, World and other web pages (copied from github.com/emilkowalski/skills, MIT). The rule is in « Animations » of `apps/expo/AGENTS.md`.

## Workspace layout

- `apps/expo` — multiplatform Expo application for iOS, Android, and Web (`@bible-strong/expo`).
- `apps/desktop` — Tauri shell that runs the Expo web export on macOS, Windows and Linux, with Offline copies (`@bible-strong/desktop`).
- `apps/site` — public TanStack Start site (`@bible-strong/site`).
- `apps/world` — explorable illustrated world with multiplayer and games (`@bible-strong/world`).
- `apps/api` — API workspace and Firebase functions (`@bible-strong/api-functions`).
- `apps/resource-studio` — resource authoring application and workflows (`@bible-strong/resource-studio`).
- `packages/resource-service` — resource publication and delivery service.
- `packages/resource-domain` — shared resource schemas, identities, and invariants.
- `packages/resource-catalog` — generated catalog of published artifacts.
- `packages/bible-reference-parser` — Bible passage reference parser.
- `packages/help-guide` — the cards of the in-app guide, in the seven languages of the app.
- `packages/commentary-translation-service` — translates a section of a commentary for Premium, once a language.
- `packages/worker-access` — App Check, Premium and browser checks shared by the Workers.
- `packages/ai-contract` — public API contract of the separately hosted study assistant.

App-specific instructions live in nested `AGENTS.md` files. In particular, read `apps/expo/AGENTS.md` before changing the Expo app, `apps/desktop/AGENTS.md` before changing the desktop app, and `apps/world/AGENTS.md` before changing World.

## Essential commands

```bash
yarn install
yarn typecheck
yarn lint
yarn test
yarn build
```

Start one product from the root with `yarn dev:expo`, `yarn dev:desktop` (after `yarn dev:desktop:web`), `yarn dev:site`, `yarn dev:world`, `yarn dev:api`, `yarn dev:studio`, or `yarn dev:resources`. Resource-authoring commands use the `resources:<domain>:<action>` prefix; production import, upload, and activation remain owned by the Resource service. Run a workspace-specific command with `yarn workspace <package-name> <script>`.

## Dependency rules

- Keep one root `yarn.lock`; do not add workspace lockfiles.
- Keep Yarn patches under root `.yarn/patches` and preserve `patch:` resolutions when changing affected dependencies.
- Use `workspace:*` for dependencies between workspaces when the consumer is intended to resolve the local package.
- Do not move source across contexts merely to bypass a dependency boundary. Record durable boundary changes in an ADR.
- Preserve imported repository history when reorganizing existing applications.

## Validation

Use `docs/agents/validation.md` for the canonical validation matrix. At minimum, validate the workspaces touched by a change. Run root-wide checks for dependency, lockfile, shared package, or workspace configuration changes.

## Agent skills

### Issue tracker

GitHub Issues of `smontlouis/bible-strong`, through the `gh` CLI; issue titles and bodies are written in English. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), plus the domain label `bible`. See `docs/agents/triage-labels.md`.

### Domain docs

Multi-context: `CONTEXT-MAP.md` at the root and one `CONTEXT.md` per app or package. When a skill says `GLOSSARY.md` or `GLOSSARY-MAP.md`, it means these files; never create a `GLOSSARY.md`. See `docs/agents/domain.md`.
