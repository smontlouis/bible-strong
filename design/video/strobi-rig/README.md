# Strobi rig for HyperFrames videos

Strobi, animated by the real avatar engine, in a video that HyperFrames can seek frame by frame.
Brought back from the film « Le voyage de Strobi » (2026-12-03), where every scene used it.

Why a rig: the web renderer `@bible-strong/avatar-web` runs on `requestAnimationFrame`, which
HyperFrames cannot seek. The rig replays the engine in fixed steps of 1/120 s from t = 0 and applies
a track of dated commands, so a frame depends on t only and every render is identical.

| File            | What it is                                                                          |
| --------------- | ----------------------------------------------------------------------------------- |
| `strobi-rig.ts` | The rig: `create(mount, { track })` returns `at(t)`                                 |
| `build-rig.mjs` | Bundles the rig into one script that sets the global `StrobiRig`                    |
| `strobi-fx.js`  | Two helpers of the film: `StrobiFx.spin` (turn on his own middle), `StrobiFx.streak` (speed lines). Needs GSAP loaded first |

## Build

The rig reads the engine's source from the sibling checkout
`~/Projects/bible-strong/bible-strong-avatar-lab` and Strobi from the app's reference file
(`apps/expo/src/features/study-assistant/strobi.avatar.json`).

```bash
node design/video/strobi-rig/build-rig.mjs <your-project>/assets/vendor/strobi-rig.js
```

Without an argument it writes `design/video/strobi-rig/dist/strobi-rig.js` (git-ignored). Copy
`strobi-fx.js` next to it if you want the spins and speed lines.

## Use in a composition

```html
<script src="assets/vendor/gsap.min.js"></script>
<script src="assets/vendor/strobi-rig.js"></script>

<div id="strobi"><div id="strobi-squash"></div></div>
<script>
  // [seconds, command], local to the composition
  const track = [
    [0, { state: 'idle', face: 'happy', lookAt: [0.6, -0.4] }],
    [1.2, { poke: 'bounce' }],
    [2.0, { face: 'inspecting', lookAt: [0.3, -0.8] }],
    [3.1, { face: 'surprised', poke: 'nod' }],
  ]
  const rig = StrobiRig.create(document.getElementById('strobi-squash'), { track })
  const clock = { t: 0 }
  tl.fromTo(clock, { t: 0 }, { t: 4, duration: 4, ease: 'none', onUpdate: () => rig.at(clock.t) }, 0)
</script>
```

- A command may set `state`, `clip`, `face` (`null` lets the state's face back), `lookAt`
  (`[x, y]` in −1…1, `null` to stop), `poke` (`nod`, `bounce`, `spin`) and `pose` (hold a pose,
  `null` lets go). The names are those of the catalogue listed in
  [docs/design/strobi.md](../../../docs/design/strobi.md#the-catalogue).
- `at(t)` draws the frame and returns Strobi's body centre as fractions of his box, for spins.
- Options: `seed` (default from the name, so the idle blinks are always the same) and `colors`.
- Put movement on the screen (position, scale, squash on landing) with GSAP on the wrapper; let the
  rig do the body, the eyes and the gestures.
- Cut cues on the music: in the film the music's `tempo.mjs` gave the cue times and the animation
  read them (see [the musical theme](../../../docs/design/musical-theme.md)).

## Checked

On 2026-12-16 the rig was built here and drawn in a browser: three frames (happy, surprised looking
left, inspecting) and the same picture for the same t, whether reached forward or after a seek
back.
