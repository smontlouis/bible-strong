# Bible Strong Musical Theme (Thème musical Bible Strong)

Strobi's motif is the musical theme of Bible Strong: the five notes that stand for the app and its
mascot in videos, jingles and any other sound the brand makes. **[Stéphane, 2026-12-16]**

It was written for the film « Le voyage de Strobi » (2026-12-03), where it plays in every world of
the app.

## The motif

| Note | Pitch | Starts on beat | Lasts (beats) |
| ---- | ----- | -------------- | ------------- |
| 1    | A4    | 0              | 0.5           |
| 2    | D5    | 0.5            | 0.5           |
| 3    | F#5   | 1              | 0.75          |
| 4    | E5    | 1.75           | 0.25          |
| 5    | A5    | 2              | 1.75          |

La – ré – fa# – mi – la: a rising fourth, a step, a leap, then a fall onto the fifth. It lasts four
beats, one bar of 4/4.

In code, as `[note, beat offset, beats]`:

```js
const MOTIF = [['A4', 0, 0.5], ['D5', 0.5, 0.5], ['F#5', 1, 0.75], ['E5', 1.75, 0.25], ['A5', 2, 1.75]]
```

## Its setting in the film

- Harmony: D major with a Lydian E, to sound like wonder.
- Floor: hip-hop, an 808 boom-bap beat with a light swing on the hi-hats.
- Tempo: 120 BPM, one beat every 0.5 s. This is the film's tempo, not a rule for the theme.
- Instruments: piano alone at the opening and when Strobi turns to the viewer, doubled by harp an
  octave higher, then strings, brass on the « Audio » drop, a canon one layer per beat in
  « Versions ». The film ends on the motif on the piano, resolving home to D.
- The animation is cut on its notes: in « Lexique » the Greek word unfolds on the five notes.

## Its setting for piano and orchestra

The videos that present the features of the app take a second setting, kept for the next ones.
**[Stéphane, 2026-12-28]** It was written for the « Bible Strong Kids » film.

- Harmony and tempo: the same D major with a Lydian E, at 120 BPM.
- Instruments: piano, strings, solo cello, flute, clarinet, oboe, horns, harp and timpani. No drum
  kit, no synthesiser.
- Shape: the theme on the piano alone, then on the cello, one climax, a quiet question, and the theme
  by everyone, resolving home to D.
- The recording, the score, the instruments and the credit to give are in
  [design/video/orchestra](../../design/video/orchestra/README.md).

## Source of the film's music

The film project is archived on the Windows PC (no longer on the Mac):

`E:\archive-mac\Projects\bible-strong\bible-strong-pitch\video\voyage-strobi\`

- `audio\score-film.mjs`: the final score, where `MOTIF` is defined and played.
- `audio\tempo.mjs`: the film's clock (BPM, bars, cues) shared by the music and the animation.
- `audio\voices.mjs`, `audio\synth.mjs`, `audio\sampler.mjs`: the instruments.
- `renders\`: the rendered film.
