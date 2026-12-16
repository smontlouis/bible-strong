---
name: strobi
description: Use whenever a task shows, animates, places, draws, describes or gets Strobi, the Bible Strong mascot (the periwinkle sphere with two eyes), in the app, the public site, a video, a still picture, an illustration, a store asset or a sound. Says where his reference file is, which package or tool animates him for each target (React Native, web, HyperFrames video rig, Studio picture), his catalogue of states, faces and gestures, and what he never does.
---

# Strobi

Read `docs/design/strobi.md` (from the repository root, three levels above this skill) before
doing anything with Strobi. It is the reference; this skill only routes.

## The essentials

- **Look**: a round sphere `#5b7fe5` with two dark eyes `#111316`. No arms, hands, legs, mouth,
  nose or hair; he never holds anything. His eyes, faces and gestures carry the mood.
- **Source**: `apps/expo/src/features/study-assistant/strobi.avatar.json` (identical copy in
  `apps/site/features/strobi/`). Never redraw him by hand in code.
- **Engine**: the avatar engine of `~/Projects/bible-strong/bible-strong-avatar-lab`, previewed at
  avatars.bible-strong.app.

## By target

- App iOS/Android → `@bible-strong/avatar-react-native`, as in `StrobiAvatar.tsx`. Never a JS-thread
  `requestAnimationFrame` loop.
- App web → `@bible-strong/avatar-react` (`StrobiAvatar.web.tsx`).
- Public site → `@bible-strong/avatar-web` (`apps/site/features/strobi/StrobiCharacter.tsx`).
- Video (HyperFrames) → the rig in `design/video/strobi-rig/`: read its README, build it with
  `build-rig.mjs`, script him with a track of dated commands.
- Still picture → Studio Photo Mode, a frame of the rig, or `design/store/assets/strobi.png`.
- Illustration → the `bible-strong-illustrations` skill (flat or painted Strobi rules).
- Sound → his motif, `docs/design/musical-theme.md`.

## Checks before you finish

- Only names of the catalogue are used (states, faces `neutral happy surprised sad sleepy squinted
  calm inspecting confused`, gestures `nod bounce spin`); a state that hides the face is not used
  where the face must read.
- If the reference file changed, both copies changed together.
- Strobi was looked at on screen (simulator, browser or rendered frame), not only typed.
