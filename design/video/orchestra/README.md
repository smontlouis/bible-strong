# Orchestral music for the videos

The sound Stéphane kept for the videos that present the features of the app: Strobi's theme for
piano and orchestra, first heard in the « Bible Strong Kids » film. **[Stéphane, 2026-12-28]**
Start the next pieces from it. The theme itself and its rules are in
[docs/design/musical-theme.md](../../../docs/design/musical-theme.md).

| File                     | What it is                                                                |
| ------------------------ | ------------------------------------------------------------------------- |
| `bible-strong-kids.m4a`  | The piece to listen to: 33 s, music alone, without the film's effects     |
| `bible_strong_kids.py`   | Its score: 15 bars at 120 BPM                                             |
| `plan-by-passage.m4a`    | The second piece: the theme's five notes out of order, then put in order  |
| `plan_by_passage.py`     | Its score: 15 bars at 120 BPM, the climax where the row is dropped (16 s) |
| `one-faith.m4a`          | The third piece: one tune passed from voice to voice, then sung as a hymn |
| `one_faith.py`           | Its score: 15 bars at 120 BPM, with a choir and an organ                  |
| `kids-voices.m4a`        | The fourth piece: a raven asks, seven countries answer in a waltz         |
| `kids_voices.py`         | Its score: seven countries answer a raven; made to sit under a voice      |
| `orchestra.py`           | The instruments, their seats, the hall and the mix, shared by every piece |

## Play it

It needs `ffmpeg`, `fluidsynth`, Python with `numpy` and `mido`, and two sample libraries:

- MuseScore General, for the orchestra: Debian package `musescore-general-soundfont-lossless` (MIT,
  some parts CC0 or public domain).
- Salamander Grand Piano, for the piano: npm packages `@audio-samples/piano-velocity5`, `8`, `11`
  and `13` (CC BY 3.0).

```bash
npm install --prefix /tmp/salamander @audio-samples/piano-velocity{5,8,11,13}
python3 design/video/orchestra/bible_strong_kids.py /tmp/music.wav \
  --piano /tmp/salamander/node_modules/@audio-samples
```

**Credit to give wherever a piece is published:** « Piano : Salamander Grand Piano, Alexander Holm,
CC BY 3.0 ».

## Write the next one

- Copy `bible_strong_kids.py` and keep the arc: the theme on the piano alone, the orchestra enters,
  a solo cello takes the theme, one climax, a quiet bar or two, then the theme by everyone and home
  to D.
- Place the climax and the quiet bars on the scenes of the film, and cut the film on the bars.
- Give each part a `swell`. Strings that hold one level sound like a machine.
- Slow bows start before the beat (`BOW`, `CELLO_BOW`), or they are heard late.
- Listen before delivering: an agent can check the notes and the levels, not the beauty.
