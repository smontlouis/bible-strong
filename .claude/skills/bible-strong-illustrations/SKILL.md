---
name: bible-strong-illustrations
description: Create or adapt any Bible Strong illustration, in one of its two house styles - Painted Scenes (bible-strong-peinture-v1, painted frames of people, places and moments, for home cards, Strobi's experiences, meditations, portraits, Timeline) or Illustrated Worlds (bible-strong-univers-v1, flat colors explaining an app feature on the site, onboarding, new tab). Picks the style from the use. Not for interface mockups, logos, or UI icons.
---

# Bible Strong Illustrations

Produce an image consistent with one of Bible Strong's two illustration styles, respecting the requested subject and usage. This skill provides art direction; the `codex-imagegen` skill provides the generation and editing workflow.

## Pick the Style First

Read the rule in [`docs/charte-graphique.md`](../../../docs/charte-graphique.md) and [`docs/design/painted-scenes.md`](../../../docs/design/painted-scenes.md#which-style-where):

- **Painted Scenes** (`bible-strong-peinture-v1`) for every picture of people, places and moments, from the Bible or from today: home cards, Strobi's experiences, meditations, portraits, places, Timeline. Follow [`painted-scenes.md`](../../../docs/design/painted-scenes.md) for the reference grid, the prompt template, Strobi's construction and the checks; the rest of this skill (flat references, transparent background) does not apply to it.
- **Illustrated Worlds** (`bible-strong-univers-v1`) only to explain a feature of the app at work, in a tool screen: public site feature sections, onboarding, new tab, empty states. The rest of this skill describes that style.

The two styles never share a screen. If the request would put a flat drawing beside painted pictures, say so and propose the painted style.

## Load the Reference

This skill belongs to the Bible Strong repository. Resolve the following paths from the skill directory, even when the working directory is elsewhere: the repository root is three levels above.

- Read the [style guide](../../../docs/design/illustrations.md): the source of truth for invariants, color worlds, the gallery, and the master prompt.
- Consult the [brand guidelines](../../../docs/charte-graphique.md) for brand or interface integration questions.
- Gallery images live in [`apps/site/public/images/landing/`](../../../apps/site/public/images/landing/). Resolve their paths from the repository; do not depend on a personal `/Users/...` path.

Keep detailed rules and examples in the documentation rather than duplicating them in the skill. If a reference is missing, search the repository for its new location and explain what is unavailable before claiming to reproduce the style.

## Build the Scene

From the request, determine the main action, placement, aspect ratio, and color world. Reuse information already provided; choose reasonable defaults when sufficient. When proposing a color for a feature absent from the table, identify it as a choice for this brief rather than an existing official color.

Select one or two relevant illustrations from the gallery, inspect them, and attach them to generation. Identify their roles: drawing, palette, or composition reference. A style reference is not an instruction to copy the entire character or scene. For edits, distinguish the target image from supporting references and specify what to preserve.

Carry these constraints into the prompt:

- Large rounded color masses, monochromatic characters, and simple expressions.
- **No systematic outer outline; retain fine lines for faces, hands, and objects.** “Without outlines” does not mean removing all drawn details.
- A readable gesture, one main object, and a limited palette; accessories explain the function.
- A genuinely transparent background by default. A viewer's black background and export halos are not part of the style.
- Historical images may have subtle grain or stronger lines; do not amplify those deviations.

Adapt the guide's master prompt to the subject. Explicit user choices override defaults. Do not add quotations, readable text, logos, or scenery absent from the brief. If Greek or Hebrew is requested, supply and check the exact spelling.

## Generate, Check, and Deliver

To create or edit an image, load the `codex-imagegen` skill and generate with the `codex-imagegen` CLI. Do not switch to a paid API or another model without an explicit request. If the tool is unavailable, explain the limitation; do not silently substitute SVG or an HTML mockup. A request for a prompt or analysis alone does not trigger generation.

Compare the output with the references: shapes and lines, dominant color, action, anatomy, readability at the target size, transparency, and clean edges on light and dark backgrounds. Correct concrete deviations while preserving satisfactory elements. Attached references improve consistency but do not guarantee identical results.

Follow the `codex-imagegen` save rules. For project-bound deliverables, keep the final file in the repository with the exact prompt, reference filenames, and the style identifier. Preserve originals and keep alpha when exporting PNG or WebP.

Creating an illustration does not imply replacing existing assets, changing the interface, or publishing the site. Integrate the image only when requested. Show the result and its path, noting any validation limitations.

## Invocation Examples

- “Use $bible-strong-illustrations for a square note-taking scene with a transparent background.”
- “With $bible-strong-illustrations, propose three illustrations for comparing Bible versions.”
- “Use $bible-strong-illustrations to adapt this scene to the Comparison world's violet palette while preserving its composition.”
