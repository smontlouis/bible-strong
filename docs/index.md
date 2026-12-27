# Documentation Index

This directory is the repo-level reference set for agents and humans working on Bible Strong.

## Visual Identity

- [Bible Strong Brand Guidelines](charte-graphique.md): shared visual identity and illustration styles.
- [Bible Strong Illustrated Worlds](design/illustrations.md): `bible-strong-univers-v1`, visual references, drawing rules, color families, and reusable generation prompts.
- [Strobi](design/strobi.md): the mascot's reference file, how to animate him in the app, the site, videos and pictures, his catalogue and his rules.
- [Bible Strong Musical Theme](design/musical-theme.md): Strobi's motif, the five notes that stand for the brand in videos and sound.

## Start Here

| Document | Purpose |
|---|---|
| `../CONTEXT-MAP.md` | Monorepo context map and links to each bounded-context glossary. |
| `source-tree.md` | Monorepo workspace map and package ownership. |
| `dev-guide.md` | Root setup, workspace scripts, Yarn patches, and validation. |
| `architecture.md` | System architecture and cross-cutting flows. |
| `app-flows.md` | Detailed product flows, screens, states, and route inventory. |
| `assets/app-flows/dist/index.html` | Built React Flow app flow map with pan, zoom, drag, curated-flow filters, inventory filters, thumbnails, and detail panel. |
| `assets/app-flows/data/curated-flows.json` | Manual source of product surfaces, user flows, and explicit transitions between captures. |
| `assets/app-flows/data/app-flows.json` | Structured app-flow graph generated from the screenshot manifest and curated flows. |
| `assets/app-flows/data/screenshots.json` | Versioned screenshot manifest for visual and agent-consumable flow mapping. |
| `assets/app-flows/capture-notes.md` | Argent capture notes, limitations, state mutations, and remaining capture targets. |
| `study-workspace-domain-reference.md` | Detailed mobile product invariants and implementation references; not a glossary. |
| `data-models.md` | Persisted state, local databases, Firestore sync, and identifiers. |
| `relations-architecture.md` | Target architecture for a unified relation graph, query strategy, and denormalized indexes. |
| `conventions.md` | Coding conventions and project-specific rules. |
| `bible-viewer-native-migration-audit.md` | Synthesis for migrating the Bible reader from DOM/WebView to native SwiftUI/Compose components. |
| `bible-viewer-swiftui-audit.md` | iOS-specific audit for a SwiftUI/native Bible reader. |
| `bible-viewer-compose-audit.md` | Android-specific audit for a Jetpack Compose/native Bible reader. |
| `bible-lausanne-source.md` | Lausanne Bible source provenance, generation, versification mapping, and validation. |
| `research/clementine-vulgate-source.md` | Clementine Vulgate source provenance, public-domain review, canon, and import recommendations. |

## Resource Architecture

| Document | Purpose |
|---|---|
| `online-resources-design.md` | Target online-first architecture. Its status section distinguishes design work from implemented local behavior. |
| `online-resources-offline-audit.md` | Historical June 2026 audit, retained for context and explicitly marked as a snapshot. |
| `adr/0013-pair-canonical-bible-text-with-optional-strong-sidecars.md` | Canonical Bible text and optional version-specific Strong indexes. |
| `adr/0014-pair-original-language-text-with-localized-interlinear-indexes.md` | BHG canonical text and localized interlinear indexes. |
| `adr/0015-use-storage-generation-for-offline-copy-updates.md` | Superseded Cloud Storage generation strategy. |
| `adr/0025-use-catalog-sha-for-r2-offline-copy-updates.md` | R2 artifact delivery and catalog SHA-256 update detection. |
| `adr/0017-own-strong-routes-under-strong.md` | Ownership and navigation of standalone Strong pages. |
| `adr/0021-package-all-offline-resources-as-zip.md` | ZIP packaging, mobile catalog, validation, and installation strategy. |
| `research/legacy-bible-strong-upgrade-workflow.md` | Historical migration analysis for legacy Strong Bible installations. |
| `research/strong-bible-local-storage.md` | Local storage design research for canonical Bibles and Strong sidecars. |
| `research/step-interlinear-runtime-artifacts.md` | Runtime artifact research for STEP/BHG interlinear data. |

## Agent-Specific Docs

| Document | Purpose |
|---|---|
| `agents/validation.md` | Canonical checks before finishing work. |
| `agents/orchestration.md` | How work lands on `master`: directly, or through an `/issue` lane and a pull request. |
| `agents/smoke-tests.md` | Manual/mobile smoke paths and evidence expectations. |
| `agents/sensitive-areas.md` | Areas requiring extra care or explicit approval. |
| `agents/observability.md` | Error reporting and debugging signals. |
| `agents/issue-tracker.md` | Issue tracker configuration. |
| `agents/triage-labels.md` | Canonical triage labels. |
| `agents/domain.md` | How agents should consume domain docs. |

## Decision Records

ADRs live in `adr/`. Do not invent ADRs retroactively; add one when a new durable engineering decision is made or when an existing implicit decision is confirmed.

`adr/0032-adopt-yarn-workspace-monorepo.md` records the workspace layout, package names, imported histories, and Yarn patch policy.
