"""Music of the « Une foi, des traditions » film (2026-12-28): Strobi's theme, one tune, many voices.

15 bars at 120 BPM, D major with a Lydian E. Each note of the opening belongs to another instrument;
then everyone sings the theme in unison (what all believe), three voices answer one after the other,
two melodies share the same bars (one verse, two readings), and the hymn closes on an Amen.
No instrument stands for a tradition.
"""

from orchestra import Score, main, pitch

THEME = [
    ("A4", 0, 0.5),
    ("D5", 0.5, 0.5),
    ("F#5", 1, 0.75),
    ("E5", 1.75, 0.25),
    ("A5", 2, 1.75),
]
WONDER = [
    ("B4", 0, 0.5),
    ("E5", 0.5, 0.5),
    ("G#5", 1, 0.75),
    ("F#5", 1.75, 0.25),
    ("B5", 2, 1.9),
]
AFTER = [("G5", 0, 1), ("F#5", 1, 1), ("E5", 2, 1.9)]
STRINGS = ("violins1", "violins2", "violas", "cellos", "basses")
# One or two chords per bar, from the violins down to the basses.
HARMONY = {
    1: [("B4", "G#4", "E4", "B3", None)],
    2: [("A4", "F#4", "D4", "A3", "D2")],
    3: [("B4", "G4", "D4", "B3", "G2"), ("C#5", "G4", "E4", "A3", "A2")],
    6: [("B4", "F#4", "D4", "B3", "B1"), ("B4", "G4", "D4", "B3", "G2")],
    7: [("B4", "G4", "E4", "B3", "E2"), ("C#5", "G4", "E4", "A3", "A2")],
    8: [(None, "F#5", "D4", "A3", "D2")],
    9: [(None, "G#4", "E4", "B3", "D2")],
    10: [("B4", "G4", "D4", "B3", "G2"), ("A4", "F#4", "D4", "A3", "F#2")],
    11: [("B4", "G4", "E4", "B3", "E2"), ("A4", "G4", "C#4", "A3", "A2")],
    12: [("F#4", "D4", "B3", "F#3", "B1"), ("G4", "D4", "B3", "G3", "G2")],
    13: [(None, "G4", "D4", "B3", "G2"), (None, "A4", "E4", "A3", "A2")],
    14: [("D5", "B4", "G4", "D4", "D2"), ("D5", "A4", "F#4", "D4", "D2")],
}
STRING_SWELL = [18, 34, 40, 44, 40, 44, 54, 88, 104, 92, 54, 58, 30, 96, 88]
TROT_BARS = (2, 3, 10, 11)
LAST_BAR = 14
BOW = -0.12
CELLO_BOW = -0.05
BREATH = -0.06

score = Score(bpm=120, seed=31)


def strings():
    for bar, chords in HARMONY.items():
        length = 4 / len(chords)
        for half, chord in enumerate(chords):
            for part, note in zip(STRINGS, chord):
                if not note or (part == "basses" and bar in TROT_BARS):
                    continue
                held = 4.2 if bar == LAST_BAR and half else length
                velocity = 84 if bar in (8, 9, 13) else 62
                score.add(part, note, bar * 4 + half * length, held * 1.02, velocity, BOW)
    for part in STRINGS:
        score.swell(part, (0, 18), (31.9, 104), (57.5, 84), (61, 18))
        for bar, level in enumerate(STRING_SWELL):
            score.swell(part, (bar * 4 + 0.2, level * 0.86), (bar * 4 + 2.4, level * 1.04))


def trot():
    """The reader's pace: harp quavers over plucked basses and violas."""
    for bar in TROT_BARS:
        chords = HARMONY[bar]
        length = 4 / len(chords)
        for half, chord in enumerate(chords):
            _, high, middle, low, bass = (pitch(note) for note in chord)
            beat = bar * 4 + half * length
            score.add("pizz_basses", bass, beat, 0.8, 78)
            score.add("pizz_basses", low - 12, beat + length - 1, 0.7, 62)
            wave = (low, middle, high, middle, low + 12, high, middle, high)
            for step in range(int(length * 2)):
                score.add("harp", wave[step], beat + step * 0.5, 0.9, 60 + (8 if step % 4 == 0 else 0))
            for step in range(int(length)):
                score.add("pizz_violas", (middle, high)[step % 2], beat + step + 0.5, 0.4, 54)


def gathering():
    """Bars 0–1: eleven notes, eleven instruments, one for each tradition that takes its place."""
    opening = [(part, *note) for part, note in zip(("piano", "horns", "clarinet", "oboe", "flute"), THEME)]
    opening.append(("solo_cello", "F#4", 3, 1))
    parts = ("marimba", "harp", "celesta", "pizz_violins", "violins1")
    opening += [(part, note, beat + 4, length) for part, (note, beat, length) in zip(parts, WONDER)]
    for part, note, beat, _ in opening:
        score.add(part, note, beat, 2.2 if beat < 4 else 1.9, 82)
        score.add("piano", note, beat, 1.6, 46)
    for part in ("horns", "clarinet", "oboe", "flute", "solo_cello"):
        score.swell(part, (0, 92), (2.5, 84), (5, 44), (7.5, 40))
    score.add("choir_low", "B3", 6, 2, 50)
    score.add("choir_high", "G#4", 6, 2, 50)


def questions():
    """Bars 2–3: the lists of the app; a light tune, and a bell for each tap."""
    score.melody("clarinet", 2, THEME, 76)
    score.swell("clarinet", (7.9, 80), (10, 100), (12, 50))
    score.melody("flute", 3, [("B5", 0, 1), ("A5", 1, 0.5), ("G5", 1.5, 0.5), ("E5", 2, 1.8)], 70)
    score.swell("flute", (11.9, 78), (14, 96), (15.9, 50))
    score.add("celesta", "A5", 11, 0.8, 70)
    score.add("celesta", "C#6", 15, 0.8, 72)


def all_together():
    """Bars 4–5: what all believe. One tune, no harmony: everyone sings the same notes."""
    for bar, phrase in ((4, THEME), (5, AFTER)):
        score.melody("choir_high", bar, phrase, 84, legato=1.1, shift=BOW)
        score.melody("choir_low", bar, phrase, 82, transpose=-12, legato=1.1, shift=BOW)
        score.melody("violins1", bar, phrase, 66, legato=1.1, shift=BOW)
        score.melody("violas", bar, phrase, 64, transpose=-12, legato=1.1, shift=BOW)
        score.melody("solo_cello", bar, phrase, 72, transpose=-24, legato=1.08, shift=CELLO_BOW)
        score.melody("piano", bar, phrase, 52)
    score.add("organ", "D3", 20, 4.2, 60)
    score.add("organ", "D2", 20, 4.2, 60)
    score.swell("solo_cello", (15.9, 70), (18, 98), (20, 84), (22, 92), (24.2, 40))


def answers():
    """Bars 6–7: three positions open, three voices enter one after the other, each higher."""
    entries = (
        ("horns", 26, ("D4", "G4", "B4", "A4"), "B4"),
        ("oboe", 28, ("B4", "E5", "G5", "F#5"), "A5"),
        ("violins1", 30, ("E5", "A5", "C#6", "B5"), None),
    )
    for part, start, head, landing in entries:
        for note, (_, beat, length) in zip(head, THEME):
            score.add(part, note, start + beat, length * 1.06, 92, BREATH)
            score.add("piano", note, start + beat, length, 62)
        if landing:
            score.add(part, landing, start + 2, 1.9, 88, BREATH)
    score.swell("horns", (25.8, 84), (28, 100), (30, 74), (31.9, 84))
    score.swell("oboe", (27.8, 92), (30, 112), (32, 70))
    score.melody("clarinet", 6, [("F#4", 0, 1), ("D4", 1, 1)], 60)
    score.swell("clarinet", (23.9, 60), (26, 80), (26.4, 60))
    for step, note in enumerate(("A3", "C#4", "E4", "G4", "A4", "C#5", "E5", "G5", "A5", "C#6", "E6", "A6")):
        score.add("harp", note, 30.5 + step * 0.125, 1.5, 48 + step * 3)
    for step in range(12):
        score.add("timpani", "A2", 30.5 + step * 0.125, 0.25, 26 + step * 4)


def two_readings():
    """Bars 8–9: the theme and another tune, true to the same chords, heard together."""
    other = {
        8: [("D5", 0, 1), ("A4", 1, 1), ("F#4", 2, 1), ("A4", 3, 1)],
        9: [("B4", 0, 1), ("G#4", 1, 1), ("E4", 2, 1.9)],
    }
    for bar, phrase in ((8, THEME), (9, WONDER)):
        score.melody("violins1", bar, phrase, 102, transpose=12 if bar == 8 else 0, legato=1.1, shift=BOW)
        score.melody("choir_high", bar, phrase, 92, legato=1.1, shift=BOW)
        score.melody("flute", bar, phrase, 72, transpose=12)
        score.melody("piano", bar, phrase, 82)
        score.melody("horns", bar, other[bar], 92, legato=1.06, shift=BREATH)
        score.melody("solo_cello", bar, other[bar], 92, transpose=-12, legato=1.08, shift=CELLO_BOW)
        score.melody("choir_low", bar, other[bar], 86, transpose=-12, legato=1.1, shift=BOW)
        root = "D" if bar == 8 else "E"
        fifth = "A3" if bar == 8 else "B3"
        for note in (root + "3", fifth, root + "4"):
            score.add("organ", note, bar * 4, 4, 66)
    score.swell("horns", (32, 102), (36, 92), (39.6, 44))
    score.swell("flute", (31.9, 88), (34, 100), (39.6, 50))
    score.swell("solo_cello", (32, 108), (36, 100), (39.6, 60))
    score.add("timpani", "D2", 32, 1.5, 80)
    for note, beat in (("D2", 32), ("A2", 33), ("D3", 34), ("D2", 36), ("B2", 37), ("E3", 38)):
        score.add("piano", note, beat, 2, 66)


def dialogue():
    """Bars 10–11: two voices compared. They speak in turn, then together."""
    score.melody("solo_cello", 10, [("D4", 0, 0.5), ("G4", 0.5, 0.5), ("B4", 1, 1)], 84, shift=CELLO_BOW)
    score.melody("oboe", 10, [("A4", 2, 0.5), ("D5", 2.5, 0.5), ("F#5", 3, 1)], 78)
    score.melody("solo_cello", 11, [("G4", 0, 1), ("E4", 1, 1), ("C#4", 2, 1.9)], 82, shift=CELLO_BOW)
    score.melody("oboe", 11, [("B4", 0, 1), ("G5", 1, 1), ("E5", 2, 1.9)], 76)
    score.swell("solo_cello", (40, 88), (41.5, 100), (44, 84), (46, 98), (47.9, 46))
    score.swell("oboe", (41.8, 84), (43.5, 98), (46, 92), (47.9, 44))
    score.add("celesta", "D6", 42, 0.8, 68)
    score.add("celesta", "B5", 44, 0.8, 68)


def listening():
    """Bar 12: the piano alone over a hushed choir."""
    score.melody(
        "piano", 12, [("F#5", 0, 1), ("B4", 1, 0.5), ("D5", 1.5, 0.5), ("G5", 2, 1), ("F#5", 3, 1)], 60
    )
    for note, beat in (("B2", 48), ("F#3", 48.5), ("G2", 50), ("D3", 50.5)):
        score.add("piano", note, beat, 1.8, 48)
    for part, first, second in (
        ("choir_high", "F#4", "G4"),
        ("choir_high", "D4", "D4"),
        ("choir_low", "B3", "B3"),
    ):
        score.add(part, first, 48, 2, 56, BOW)
        score.add(part, second, 50, 2, 56, BOW)


def home():
    """Bars 13–14: everyone, each in its own part this time, and an Amen."""
    score.melody("violins1", 13, THEME, 102, transpose=12, legato=1.1, shift=BOW)
    score.melody("choir_high", 13, THEME, 94, legato=1.1, shift=BOW)
    score.melody("horns", 13, THEME, 90, legato=1.06, shift=BREATH)
    score.melody("piano", 13, THEME, 82)
    score.melody("flute", 13, THEME, 72, transpose=12)
    for note, beat, length in (("G3", 52, 1), ("B3", 53, 1), ("C#4", 54, 1), ("E4", 55, 1)):
        score.add("choir_low", note, beat, length * 1.06, 86, BOW)
    for step in range(14):
        score.add("timpani", "A2", 54 + step * 0.143, 0.3, 28 + step * 3)
    score.add("timpani", "D2", 56, 2, 68)
    # The Amen: G over a held D, then D.
    amen = (("choir_high", "G4", "F#4"), ("choir_high", "D5", "D5"), ("choir_low", "B3", "A3"))
    for part, first, second in (
        *amen,
        ("choir_low", "D3", "D3"),
        ("horns", "B3", "A3"),
        ("horns", "G4", "F#4"),
    ):
        score.add(part, first, 56, 2, 84, BOW)
        score.add(part, second, 58, 3.4, 74, BOW)
    for note, beat, length in (
        ("D2", 56, 5.4),
        ("D3", 56, 5.4),
        ("G3", 56, 2),
        ("B3", 56, 2),
        ("F#3", 58, 3.4),
        ("A3", 58, 3.4),
    ):
        score.add("organ", note, beat, length, 62)
    score.swell("horns", (51.5, 76), (54, 106), (56, 88), (58, 70), (61, 16))
    score.swell("flute", (51.9, 86), (55, 100), (56, 60))
    for step, note in enumerate(("D3", "A3", "D4", "F#4", "A4", "D5", "F#5", "A5", "D6")):
        score.add("harp", note, 58 + step * 0.1, 4, 56 + step * 2)
    for note, beat in (("D2", 56), ("G4", 56.04), ("B4", 56.06), ("A2", 58), ("F#4", 58.04), ("A4", 58.06)):
        score.add("piano", note, beat, 4, 54)
    score.add("celesta", "D6", 59, 3, 54)


def choir_and_organ():
    """Their swells over the whole piece."""
    for part in ("choir_high", "choir_low"):
        score.swell(part, (5.9, 30), (7.4, 62), (8, 30), (15.7, 62), (18, 92), (20, 80), (22, 92), (24.2, 40))
        score.swell(
            part, (31.7, 96), (34, 112), (36, 100), (38, 108), (40, 40), (47.8, 34), (50, 50), (51.8, 60)
        )
        score.swell(part, (52, 92), (54, 114), (56, 96), (58, 84), (61.4, 14))
    score.swell(
        "organ",
        (19.9, 40),
        (22, 70),
        (24, 40),
        (31.8, 90),
        (38, 90),
        (40, 40),
        (55.9, 70),
        (58, 84),
        (61.4, 20),
    )


strings()
trot()
gathering()
questions()
all_together()
answers()
two_readings()
dialogue()
listening()
home()
choir_and_organ()

if __name__ == "__main__":
    main(score, seconds=33)
