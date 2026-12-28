"""Music of the « Bible Strong Kids » film (2026-12-28): Strobi's theme for piano and orchestra.

15 bars at 120 BPM, D major with a Lydian E. One bar lasts 2 s, and the film is cut on the bars.
"""

from orchestra import Score, main, pitch

THEME = [
    ("A4", 0, 0.5),
    ("D5", 0.5, 0.5),
    ("F#5", 1, 0.75),
    ("E5", 1.75, 0.25),
    ("A5", 2, 1.75),
]
# The same theme a step higher, on the chord of E over D: the « wonder » colour.
WONDER = [
    ("B4", 0, 0.5),
    ("E5", 0.5, 0.5),
    ("G#5", 1, 0.75),
    ("F#5", 1.75, 0.25),
    ("B5", 2, 1.75),
]
CLIMAX = [("D5", 0, 0.5), ("F#5", 0.5, 0.5), ("B5", 1, 1), ("A5", 2, 1), ("F#5", 3, 1)]
ANSWER = [("G5", 0, 0.5), ("F#5", 0.5, 0.5), ("E5", 1, 1), ("D5", 2, 2)]
RISE = [
    ("D5", 0, 0.5),
    ("F#5", 0.5, 0.5),
    ("B5", 1, 1.5),
    ("A5", 2.5, 0.5),
    ("F#5", 3, 1),
]

STRINGS = ("violins1", "violins2", "violas", "cellos", "basses")
# One line per bar, one chord or two, from the violins down to the basses.
HARMONY = [
    [("", "F#4", "D4", "A3", "")],
    [("B4", "G#4", "E4", "B3", "D2")],
    [("A4", "F#4", "D4", "A3", "D2")],
    [("A4", "F#4", "D4", "B3", "B1")],
    [("B4", "F#4", "D4", "B3", "G2")],
    [("A4", "E4", "D4", "A3", "A2")],
    [("A4", "F#4", "D4", "A3", "D2")],
    [("B4", "G#4", "E4", "B3", "D2")],
    [("D5", "B4", "F#4", "B3", "B1")],
    [("D5", "B4", "G4", "B3", "G2")],
    [("A4", "F#4", "D4", "A3", "F#2")],
    [("B4", "G4", "D4", "B3", "G2"), ("A4", "E4", "C#4", "A3", "A2")],
    [("D5", "B4", "F#4", "B3", "B1")],
    [("B4", "G4", "D4", "B3", "G2"), ("C#5", "A4", "E4", "A3", "A2")],
    [("D5", "A4", "F#4", "D4", "D2")],
]
STRING_SWELL = [30, 46, 56, 60, 68, 72, 60, 68, 92, 96, 46, 58, 76, 98, 88]
VIOLIN_MELODY_BARS = (4, 5, 8, 9, 12, 13)
PIZZICATO_BARS = (2, 3, 4, 5, 6, 7, 12)
LAST_BAR = 14
# Slow bows start a little before the beat, to be heard on it.
BOW = -0.12
CELLO_BOW = -0.05
BREATH = -0.06

score = Score(bpm=120, seed=11)


def sustained_strings():
    for bar, chords in enumerate(HARMONY):
        length = 4 / len(chords)
        for half, chord in enumerate(chords):
            beat = bar * 4 + half * length
            for part, note in zip(STRINGS, chord):
                if not note or (part == "violins1" and bar in VIOLIN_MELODY_BARS):
                    continue
                if part == "basses" and bar in PIZZICATO_BARS:
                    continue
                if bar in (2, 3) and part.startswith("violins"):
                    score.add(part, note, beat, length * 0.98, 48, BOW)
                    continue
                held = 4.6 if bar == LAST_BAR else length
                score.add(
                    part, note, beat, held * 1.02, 80 if bar in (8, 9, 13) else 64, BOW
                )
    for part in STRINGS:
        score.swell(part, (0, 18), (57.5, 86), (60.5, 22))
        for bar, level in enumerate(STRING_SWELL):
            score.swell(
                part, (bar * 4 + 0.2, level * 0.86), (bar * 4 + 2.4, level * 1.04)
            )


def harp_waves():
    for bar in range(1, 14):
        if bar == 10:
            continue
        chords = HARMONY[bar]
        length = 4 / len(chords)
        for half, chord in enumerate(chords):
            a, b, c, d = sorted(pitch(note) for note in chord[:4])  # without the basses
            rising = [a, b, c, d, b + 12, c + 12, b + 12, c]
            turning = [a, c, b + 12, c, a + 12, b + 12, c, b]
            wave = rising if bar % 2 else turning
            for step in range(int(length * 2)):
                velocity = 40 if bar < 2 or bar == 11 else 52
                velocity += 9 if step % 4 == 0 else 0
                velocity += 3 * step if bar in (7, 13) else 0
                score.add(
                    "harp",
                    wave[step % 8],
                    bar * 4 + half * length + step * 0.5,
                    1.6,
                    velocity,
                )
    for step, note in enumerate(("A3", "D4", "F#4", "A4", "D5", "F#5", "A5", "D6")):
        score.add("harp", note, 29 + step * 0.12, 2, 58 + step * 3)
    for step, note in enumerate(("D3", "A3", "D4", "F#4", "A4", "D5", "F#5", "A5")):
        score.add("harp", note, 56 + step * 0.085, 5, 56 + step * 2)


def pizzicati():
    for bar in PIZZICATO_BARS:
        _, violin, viola, cello, bass = HARMONY[bar][0]
        beat = bar * 4
        octave = 12 if pitch(bass) < pitch("E2") else 0
        score.add("pizz_basses", bass, beat, 1, 84)
        score.add("pizz_basses", pitch(bass) + octave, beat + 2.5, 0.5, 60)
        score.add("pizz_cellos", cello, beat + 2, 1, 62)
        score.add("pizz_basses", bass, beat + 3, 0.6, 66)
        for step, note in enumerate((viola, violin, viola, violin)):
            part = "pizz_violins" if step % 2 else "pizz_violas"
            score.add(part, note, beat + step + 0.5, 0.4, 63 if step == 3 else 58)


def opening():
    """Bars 0–3: the piano alone, then the woodwinds answer."""
    score.melody("piano", 0, THEME, 66)
    score.melody("piano", 1, WONDER, 62)
    score.melody("clarinet", 1, [("E4", 1, 1), ("B4", 2, 2)], 52)
    score.swell("clarinet", (4, 50), (6, 80), (8, 40))
    score.melody("piano", 2, THEME, 72)
    score.melody("flute", 2, THEME, 66, transpose=12)
    score.swell("flute", (7.9, 70), (10, 92), (12, 60))
    score.melody(
        "oboe", 3, [("F#5", 0, 1), ("E5", 1, 0.5), ("D5", 1.5, 0.5), ("B4", 2, 2)], 60
    )
    score.swell("oboe", (12, 70), (14, 92), (16, 50))
    score.melody("piano", 3, [("B5", 2.5, 0.5), ("A5", 3, 0.5), ("F#5", 3.5, 0.5)], 50)


def journey():
    """Bars 4–7: the violins sing, then the solo cello takes the theme."""
    phrase = [
        ("B4", 0, 0.5),
        ("D5", 0.5, 0.5),
        ("G5", 1, 1),
        ("F#5", 2, 1),
        ("D5", 3, 1),
    ]
    score.melody("violins1", 4, phrase, 74, legato=1.08, shift=BOW)
    score.melody(
        "violins1",
        5,
        [("E5", 0, 1.5), ("D5", 1.5, 0.5), ("E5", 2, 2)],
        72,
        legato=1.08,
        shift=BOW,
    )
    score.melody("flute", 5, [("A5", 2, 0.5), ("B5", 2.5, 0.5), ("C#6", 3, 1)], 56)
    score.swell("flute", (21.8, 60), (23.5, 90), (24.2, 40))
    score.melody("solo_cello", 6, THEME, 84, transpose=-12, legato=1.1, shift=CELLO_BOW)
    score.melody("piano", 6, [("D5", 2, 0.5), ("E5", 2.5, 0.5), ("F#5", 3, 1)], 48)
    score.melody(
        "solo_cello", 7, WONDER, 86, transpose=-12, legato=1.1, shift=CELLO_BOW
    )
    score.swell("solo_cello", (24, 78), (26.5, 108), (28, 84), (30.5, 118), (31.8, 70))
    score.melody("flute", 7, [("E6", 2, 0.5), ("F#6", 2.5, 0.5), ("G#6", 3, 1)], 50)
    score.swell("flute", (29.9, 50), (31.6, 88), (32.2, 30))


def climax():
    """Bars 8–9: violins, horns, piano and flute together."""
    for bar, phrase in ((8, CLIMAX), (9, ANSWER)):
        score.melody("violins1", bar, phrase, 96, legato=1.1, shift=BOW)
        score.melody("horns", bar, phrase, 82, transpose=-12, legato=1.06, shift=BREATH)
        score.melody("piano", bar, phrase, 78)
        score.melody("flute", bar, phrase, 66, transpose=12)
    score.swell("horns", (32, 66), (33.5, 96), (36, 88), (37.5, 92), (39.8, 40))
    score.swell("flute", (32.3, 84), (35, 96), (39.8, 50))
    for note, beat in (
        ("B2", 32),
        ("F#3", 33),
        ("B3", 34),
        ("G2", 36),
        ("D3", 37),
        ("G3", 38),
    ):
        score.add("piano", note, beat, 2, 62)


def question():
    """Bars 10–11: almost nothing, a piano and a cello."""
    score.melody(
        "piano", 10, [("A4", 0, 1), ("D5", 1, 1), ("F#5", 2, 1.5), ("E5", 3.5, 0.5)], 56
    )
    score.add("piano", "F#3", 40, 4, 44)
    score.add("piano", "D4", 40.03, 4, 40)
    score.melody(
        "solo_cello",
        10,
        [("D4", 2, 1), ("C#4", 3, 1)],
        66,
        legato=1.05,
        shift=CELLO_BOW,
    )
    score.melody(
        "solo_cello", 11, [("B3", 0, 2), ("A3", 2, 2)], 62, legato=1.05, shift=CELLO_BOW
    )
    score.swell("solo_cello", (41.8, 60), (44, 84), (47.8, 45))
    score.melody("piano", 11, [("D5", 0, 2), ("B4", 2, 1), ("C#5", 3, 1)], 52)
    score.add("piano", "G3", 44, 2, 42)
    score.add("piano", "A3", 46, 2, 42)
    score.melody("clarinet", 11, [("B4", 2, 0.5), ("C#5", 2.5, 0.5), ("E5", 3, 1)], 54)
    score.swell("clarinet", (45.9, 60), (47.5, 92), (48.2, 40))


def finale():
    """Bars 12–14: the rise, the theme by everyone, and home to D."""
    score.melody("violins1", 12, RISE, 80, legato=1.08, shift=BOW)
    score.melody("piano", 12, RISE, 66)
    score.melody("violins1", 13, THEME, 98, transpose=12, legato=1.1, shift=BOW)
    score.melody("horns", 13, THEME, 88, legato=1.06, shift=BREATH)
    score.melody("piano", 13, THEME, 82)
    score.melody("piano", 13, THEME, 74, transpose=12)
    score.melody("flute", 13, THEME, 70, transpose=12)
    score.swell("horns", (51.5, 70), (54, 104), (56, 92), (60, 20))
    score.swell("flute", (51.9, 86), (55, 100), (56, 60))
    for note, velocity in (("F#4", 70), ("A4", 66), ("D4", 70)):
        score.add("horns", note, 56, 4.4, velocity)
    last_chord = (
        ("D2", 56, 66),
        ("A2", 56.02, 58),
        ("F#4", 56.04, 56),
        ("D5", 56.05, 74),
    )
    for note, beat, velocity in (*last_chord, ("A5", 57.5, 44), ("D6", 58.5, 40)):
        score.add("piano", note, beat, 6, velocity)


def timpani_rolls():
    for step in range(14):
        score.add(
            "timpani",
            "D2" if step > 11 else "A2",
            54 + step * 0.143,
            0.3,
            26 + step * 3,
        )
    score.add("timpani", "D2", 56, 2, 70)
    for step in range(8):
        score.add("timpani", "F#2", 31 + step * 0.125, 0.2, 18 + step * 4)
    score.add("timpani", "B2", 32, 1.5, 56)


sustained_strings()
harp_waves()
pizzicati()
opening()
journey()
climax()
question()
finale()
timpani_rolls()

if __name__ == "__main__":
    main(score, seconds=33)
