"""Music of the « Plan passage par passage » film (2026-12-28): Strobi's theme, put in order.

15 bars at 120 BPM, D major with a Lydian E. The film shows five passages in the wrong order, and
the reader moves one. The music does the same: the second note of the theme (D) is heard in fourth
place, until the row is dropped, on bar 8, where the theme is at last played as it is.
"""

from orchestra import Score, main, pitch

THEME = [
    ("A4", 0, 0.5),
    ("D5", 0.5, 0.5),
    ("F#5", 1, 0.75),
    ("E5", 1.75, 0.25),
    ("A5", 2, 1.75),
]
JUMBLED = [
    ("A4", 0, 0.5),
    ("F#5", 0.5, 0.5),
    ("E5", 1, 0.75),
    ("D5", 1.75, 0.25),
    ("A5", 2, 1.75),
]
WONDER = [
    ("B4", 0, 0.5),
    ("E5", 0.5, 0.5),
    ("G#5", 1, 0.75),
    ("F#5", 1.75, 0.25),
    ("B5", 2, 1.75),
]
RISE = [
    ("D5", 0, 0.5),
    ("F#5", 0.5, 0.5),
    ("B5", 1, 1.5),
    ("A5", 2.5, 0.5),
    ("F#5", 3, 1),
]

STRINGS = ("violins1", "violins2", "violas", "cellos", "basses")
# One line per bar, one chord or two, from the violins down to the basses.
HARMONY = {
    1: [("D5", "B4", "F#4", "B3", ""), ("B4", "G4", "D4", "G3", "")],
    2: [("A4", "F#4", "D4", "A3", "D2")],
    3: [("B4", "F#4", "D4", "B3", "B1"), ("B4", "G4", "D4", "B3", "G2")],
    4: [("A4", "F#4", "D4", "A3", "D2")],
    5: [("B4", "G4", "D4", "B3", "G2"), ("A4", "E4", "C#4", "A3", "A2")],
    6: [("B4", "G4", "E4", "B3", "E2"), ("C#5", "G4", "E4", "A3", "A2")],
    7: [("E4", "D4", "A3", "A2", "A1")],
    8: [("A4", "F#4", "D4", "A3", "D2")],
    9: [("B4", "G#4", "E4", "B3", "D2")],
    10: [("B4", "G4", "D4", "B3", "G2"), ("A4", "F#4", "D4", "A3", "F#2")],
    11: [("B4", "G4", "E4", "B3", "E2"), ("A4", "G4", "C#4", "A3", "A2")],
    12: [("D5", "B4", "F#4", "B3", "B1")],
    13: [("B4", "G4", "D4", "B3", "G2"), ("C#5", "A4", "E4", "A3", "A2")],
    14: [("D5", "A4", "F#4", "D4", "D2")],
}
STRING_SWELL = [18, 32, 34, 38, 42, 46, 60, 38, 100, 96, 56, 60, 78, 100, 86]
VIOLIN_MELODY_BARS = (8, 9, 12, 13)
TROT_BARS = (2, 3, 4, 5, 6, 10, 11)
LAST_BAR = 14
BOW = -0.12
CELLO_BOW = -0.05
BREATH = -0.06

score = Score(bpm=120, seed=23)


def strings():
    for bar, chords in HARMONY.items():
        length = 4 / len(chords)
        for half, chord in enumerate(chords):
            for part, note in zip(STRINGS, chord):
                if not note or (part == "violins1" and bar in VIOLIN_MELODY_BARS):
                    continue
                if part == "basses" and bar in TROT_BARS:
                    continue
                held = 4.6 if bar == LAST_BAR else length
                velocity = 82 if bar in (8, 9, 13) else 62
                score.add(
                    part, note, bar * 4 + half * length, held * 1.02, velocity, BOW
                )
    for part in STRINGS:
        score.swell(part, (0, 18), (31.9, 88), (57.5, 84), (60.5, 20))
        for bar, level in enumerate(STRING_SWELL):
            score.swell(
                part, (bar * 4 + 0.2, level * 0.86), (bar * 4 + 2.4, level * 1.04)
            )


def trot():
    """The walking pace of the work: marimba quavers over plucked basses and violas."""
    for bar in TROT_BARS:
        chords = HARMONY[bar]
        length = 4 / len(chords)
        for half, chord in enumerate(chords):
            _, high, middle, low, bass = (pitch(note) for note in chord)
            beat = bar * 4 + half * length
            deep = bass + 12 if bass < pitch("E2") else bass
            score.add("pizz_basses", bass, beat, 0.8, 80)
            score.add("pizz_basses", deep, beat + length - 0.5, 0.4, 60)
            if length == 4:
                score.add("pizz_basses", low - 12, beat + 2, 0.8, 68)
            wave = (low, middle, high, middle, low + 12, high, middle, high)
            for step in range(int(length * 2)):
                velocity = 58 + (10 if step % 4 == 0 else 0) - (6 if step % 2 else 0)
                score.add("marimba", wave[step], beat + step * 0.5, 0.5, velocity)
            for step in range(int(length)):
                score.add(
                    "pizz_violas", (middle, high)[step % 2], beat + step + 0.5, 0.4, 56
                )


def jumble():
    """Bars 0–1: five cards fall in the wrong order, and nobody is sure of the tune."""
    score.melody("marimba", 0, JUMBLED, 80)
    score.melody("pizz_cellos", 0, JUMBLED, 70, transpose=-24)
    score.add("harp", "A5", 2, 2, 50)
    score.melody("clarinet", 0, [("G#4", 3, 0.5), ("A4", 3.5, 0.5)], 56)
    score.melody(
        "clarinet",
        1,
        [("A4", 0, 0.5), ("F#5", 0.5, 0.5), ("E5", 1, 0.75), ("D5", 1.75, 0.25)],
        62,
    )
    score.melody("clarinet", 1, [("B4", 2, 1.4)], 58)
    score.swell("clarinet", (2.9, 60), (5, 92), (7.6, 40))
    score.melody("pizz_violins", 1, [("D5", 3, 0.5), ("G#5", 3.5, 0.5)], 62)


def passages():
    """Bars 2–6: a note for each passage written, on the beat where the app recognises it."""
    for note, beat in (("A5", 10), ("F#5", 11.5), ("E5", 13), ("D5", 14.5)):
        score.add("celesta", note, beat, 1.4, 84)
        score.add("harp", note, beat, 1.4, 74)
        score.add("harp", pitch(note) - 12, beat, 1.4, 56)
    for step, note in enumerate(("D4", "F#4", "A4", "D5", "F#5", "A5")):
        score.add("harp", note, 16 + step * 0.08, 2, 60)
    score.melody(
        "flute",
        4,
        [("F#5", 0.5, 0.5), ("A5", 1, 1), ("G5", 2, 0.5), ("F#5", 2.5, 1.5)],
        68,
    )
    score.melody(
        "flute", 5, [("B5", 0, 1), ("A5", 1, 0.5), ("G5", 1.5, 0.5), ("E5", 2, 2)], 68
    )
    score.swell("flute", (16, 66), (18, 90), (20.5, 88), (23.8, 50))
    for note, beat in (
        ("D6", 19.5),
        ("B5", 21),
        ("A5", 22),
        ("C#6", 23),
    ):  # the reader's taps
        score.add("celesta", note, beat, 0.6, 62)
    # The verses from the first to the last, lit at once.
    for step, note in enumerate(("E4", "G4", "B4", "D5", "E5", "G5", "B5", "D6", "E6")):
        score.add("harp", note, 24 + step * 0.075, 2, 62 + step * 2)
    score.melody("oboe", 6, [("G5", 0, 1), ("F#5", 1, 0.5), ("E5", 1.5, 1.2)], 64)
    score.swell("oboe", (23.8, 66), (25, 92), (27, 50))
    score.add("celesta", "A5", 26.67, 2, 86)
    score.add("harp", "A5", 26.67, 2, 74)


def held_breath():
    """Bar 7: everything stops while one row is lifted out of its place."""
    score.melody("piano", 7, [("A4", 0, 0.5), ("F#5", 0.5, 0.5), ("E5", 1, 0.5)], 58)
    for step, note in enumerate(("D5", "C#5", "D5", "E5")):
        score.add("clarinet", note, 29.5 + step * 0.5, 0.6, 58 + step * 4)
    score.swell("clarinet", (29.3, 56), (31.8, 104), (32.2, 30))
    for step, note in enumerate(
        ("A3", "B3", "C#4", "E4", "G4", "A4", "B4", "C#5", "E5", "G5", "A5", "C#6")
    ):
        score.add("harp", note, 30.5 + step * 0.125, 1.5, 44 + step * 3)
    for step in range(12):
        score.add("timpani", "A2", 30.5 + step * 0.125, 0.25, 22 + step * 4)


def in_order():
    """Bars 8–9: the row is dropped, and the theme is itself."""
    for bar, phrase in ((8, THEME), (9, WONDER)):
        score.melody(
            "violins1",
            bar,
            phrase,
            100,
            transpose=12 if bar == 8 else 0,
            legato=1.1,
            shift=BOW,
        )
        score.melody("horns", bar, phrase, 88, legato=1.06, shift=BREATH)
        score.melody("piano", bar, phrase, 84)
        score.melody("celesta", bar, phrase, 74, transpose=12)
        score.melody("flute", bar, phrase, 70, transpose=12)
    score.swell("horns", (31.8, 76), (34, 104), (36.2, 86), (38, 100), (39.8, 40))
    score.swell("flute", (31.9, 84), (34, 98), (39.6, 50))
    score.add("timpani", "D2", 32, 1.5, 76)
    for note, beat in (
        ("D2", 32),
        ("A2", 33),
        ("F#3", 34),
        ("D2", 36),
        ("B2", 37),
        ("G#3", 38),
    ):
        score.add("piano", note, beat, 2, 66)
    for bar, chord in ((8, ("D4", "F#4", "A4", "D5")), (9, ("E4", "G#4", "B4", "E5"))):
        for step in range(8):
            score.add(
                "harp",
                chord[(0, 1, 2, 3, 2, 3, 2, 1)[step]],
                bar * 4 + step * 0.5,
                1.4,
                58,
            )


def days():
    """Bars 10–12: the cello walks on, and the plan takes shape."""
    walk = [
        ("D4", 0, 1),
        ("E4", 1, 0.5),
        ("G4", 1.5, 0.5),
        ("F#4", 2, 1.5),
        ("E4", 3.5, 0.5),
    ]
    score.melody("solo_cello", 10, walk, 82, legato=1.08, shift=CELLO_BOW)
    score.melody(
        "solo_cello",
        11,
        [("G4", 0, 1), ("B4", 1, 1), ("A4", 2, 2)],
        82,
        legato=1.08,
        shift=CELLO_BOW,
    )
    score.swell("solo_cello", (39.8, 76), (42, 104), (44, 86), (46, 112), (47.9, 60))
    score.add("celesta", "D6", 39.5, 0.6, 62)
    score.add("celesta", "F#6", 42, 0.6, 66)
    score.melody("clarinet", 11, [("E5", 2, 0.5), ("G5", 2.5, 0.5), ("A5", 3, 0.9)], 58)
    score.swell("clarinet", (45.9, 60), (47.6, 96), (48.1, 40))
    score.melody("violins1", 12, RISE, 84, legato=1.08, shift=BOW)
    score.melody("piano", 12, RISE, 68)
    for step, note in enumerate(("B3", "D4", "F#4", "B4", "D5", "F#5", "B5", "D6")):
        score.add("harp", note, 48 + step * 0.25, 1.6, 54 + step * 2)


def home():
    """Bars 13–14: everyone plays the theme; the marimba of the first bar has the last word."""
    score.melody("violins1", 13, THEME, 100, transpose=12, legato=1.1, shift=BOW)
    score.melody("horns", 13, THEME, 90, legato=1.06, shift=BREATH)
    score.melody("piano", 13, THEME, 84)
    score.melody("flute", 13, THEME, 72, transpose=12)
    score.swell("horns", (51.5, 72), (54, 106), (56, 90), (60, 18))
    score.swell("flute", (51.9, 86), (55, 100), (56, 60))
    for note, velocity in (("D4", 68), ("F#4", 68), ("A4", 64)):
        score.add("horns", note, 56, 3.6, velocity)
    for step in range(14):
        score.add(
            "timpani",
            "D2" if step > 11 else "A2",
            54 + step * 0.143,
            0.3,
            26 + step * 3,
        )
    score.add("timpani", "D2", 56, 2, 70)
    for note, beat in (("D2", 56), ("A2", 56.02), ("F#4", 56.04)):
        score.add("piano", note, beat, 6, 60)
    for step, note in enumerate(("D3", "A3", "D4", "F#4", "A4", "D5", "F#5", "A5")):
        score.add("harp", note, 56 + step * 0.085, 4, 56 + step * 2)
    for note, beat, length in THEME[:4]:
        score.add("marimba", note, 57 + beat, length, 60)
        score.add("celesta", pitch(note) + 12, 57 + beat, length, 52)
    score.add("celesta", "D6", 59, 3, 56)
    score.add("marimba", "D5", 59, 2, 54)


strings()
trot()
jumble()
passages()
held_breath()
in_order()
days()
home()

if __name__ == "__main__":
    main(score, seconds=33)
