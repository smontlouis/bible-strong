# Strobi

Strobi is the Bible Strong mascot: the study companion of the app, of the public site and of the
videos. This page says where to get him, how to animate him for each target and what he never
does. **[Stéphane, 2026-12-16]**

## Who he is

- A perfectly round periwinkle-blue sphere, `#5b7fe5`, with two dark eyes, `#111316`.
- **No arms, hands, legs, mouth, nose or hair.** He never holds anything; objects rest near him.
- His eyes and his body carry the mood: he speaks through faces, gestures and states, not words
  drawn on him.
- He accompanies the reader; the reader carries the action.
- His sound is the [musical theme](musical-theme.md), five notes he owns.

## The reference file

`apps/expo/src/features/study-assistant/strobi.avatar.json` is Strobi. Every live Strobi is drawn
from it; do not draw him again by hand in code.

- `apps/site/features/strobi/strobi.avatar.json` is an identical copy for the public site. Change
  both together.
- The file is in the first format of the avatar files (`schemaVersion: 1`): the renderers keep only
  its character (body, colours, eyes) and play the shared catalogue. Its `animations` names are
  the catalogue states the app uses.
- The Avatar Lab builds its own `dist/characters/strobi.avatar.json` (second format, character
  only). Read by the engine, it gives the same character: same body, colours and eyes; it only
  spells out the nose and mouth as disabled. Checked on 2026-12-16.

## The engine and the Studio

Strobi is animated by the Bible Strong avatar engine, in the sibling repository
`~/Projects/bible-strong/bible-strong-avatar-lab`
([GitHub](https://github.com/smontlouis/bible-strong-avatar-lab)).

- **Studio**: [avatars.bible-strong.app](https://avatars.bible-strong.app). Import the reference
  file to see Strobi play any state, hold a face, lay a gesture, read a clip on its timeline, or
  take a PNG or SVG picture (Photo Mode, transparent or coloured background).
- **Words**: Character, Clip, State, Face, Gesture are defined in the lab's `CONTEXT.md`. A State
  draws Clips and hands over to the next; a Face holds the eyes; a Gesture is laid over whatever
  plays.

### The catalogue

Every character plays the same catalogue (`packages/avatar-core/src/catalogue/` in the lab).

- **Faces (9)**: `neutral`, `happy`, `surprised`, `sad`, `sleepy`, `squinted`, `calm`,
  `inspecting`, `confused`.
- **Gestures (3)**: `nod`, `bounce`, `spin`.
- **States (50)**: `alerting`, `angry`, `approving`, `blocked`, `bored`, `bouncing`,
  `celebrate`, `coding`, `computing`, `confused`, `controlling`, `curious`, `dictating`,
  `dragging`, `drowsy`, `excited`, `failed`, `finished`, `happy`, `humming`, `idle`, `laughing`,
  `listening`, `logo`, `notifying`, `playful`, `powering-down`, `progress`, `proud`, `reading`,
  `receiving`, `running`, `sad`, `scared`, `searching`, `sending`, `showcase`, `shy`, `sleeping`,
  `spawning`, `streaming`, `surprised`, `suspicious`, `thinking`, `turntable`, `uploading`,
  `waiting`, `waking`, `working`, `writing`.

Some states turn the body into a spinner pattern and hide the face (`thinking` is one): when the
face must stay readable, pick a state that keeps it (the assistant uses `suspicious` for
thinking, see `strobiMood.ts`).

## Getting Strobi, by target

| Target | How | Example in the repo |
| --- | --- | --- |
| **App, iOS and Android** | `@bible-strong/avatar-react-native`: `createAvatar(strobiDefinition)`, then `state`, `lookAt`, gestures through the ref. The engine runs on the UI thread (Bundle Mode, see `babel.config.js`) | `apps/expo/src/features/study-assistant/StrobiAvatar.tsx` |
| **App on the web, desktop** | `@bible-strong/avatar-react`, same props | `StrobiAvatar.web.tsx` |
| **Public site** | `@bible-strong/avatar-web` (no React needed) | `apps/site/features/strobi/StrobiCharacter.tsx` |
| **Video (HyperFrames)** | The Strobi rig: the same engine, replayed in fixed steps so every frame can be sought and every render is identical | `design/video/strobi-rig/` and its README |
| **Still picture of the real Strobi** | Studio Photo Mode (PNG or SVG), or a frame of the rig | `design/store/assets/strobi.png`, `strobi-zoom.png` |
| **Illustration** (cards, scenes) | Drawn, not rendered: follow the style guides | [Illustrated Worlds](illustrations.md), [Painted Scenes](painted-scenes.md#strobi-in-a-scene) |

Each npm package README in the lab is written to be followed step by step, by a person or an agent
(setup, every prop, every error with its fix, a checklist). Read it in `node_modules` or in the lab
before an integration.

## Rules in the app

- Do not run the avatar on the JS thread: a `requestAnimationFrame` loop there cost 12–19 % CPU at
  rest and spun at 100 % in background (2026-10-21). Use the native package.
- A Strobi in a row or a card passes `settleAfterMs`, so its frame callback stops once it holds its
  pose; pass `muted` when it must not move at all.
- Strobi always moves while shown (`idle` plays round and round). Give each moment a state rather
  than a spinner: the assistant maps each step of a run to a state in `strobiMood.ts`.
- The details and their history are in `apps/expo/src/features/study-assistant/README.md`.

## Rules in videos

- Use the rig, not screen captures of the app, when Strobi must act in a scene.
- Script him with a track of dated commands (state, face, gaze, gesture); move him across the
  screen and squash him on landings around the rig, with GSAP.
- Cut his gestures on the music: the cue table of the score is the clock of the animation.
- The film « Le voyage de Strobi » (2026-12-03) is the reference of a whole film made this way. It
  is archived on the Windows PC:
  `E:\archive-mac\Projects\bible-strong\bible-strong-pitch\video\voyage-strobi\` (each scene in
  `compositions\`, the music in `audio\`).
