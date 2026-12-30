"""Music of the « Bible Strong Kids, les voix » film (2026-12-30): two notes of a raven, seven accents.

95 beats at 120 BPM: ten bars of four, then a waltz of eleven bars, then the logo. The storyteller
speaks over almost all of it, so the orchestra answers her rather than accompanies her: its tune
lives in her silences. The raven is a bassoon with two falling notes, « croa, croa ». In the waltz
every language hands them to an instrument of its own. `--english` opens the waltz in French
instead of English, as the English film does.
"""

import sys

from orchestra import Score, main, pitch

ENGLISH = "--english" in sys.argv
if ENGLISH:
    sys.argv.remove("--english")

BOW = -0.12
STRINGS = ("violins1", "violins2", "violas", "cellos", "basses")
CASTANETS, TRIANGLE, WOODBLOCK_HIGH, WOODBLOCK_LOW, TAMBOURINE, SNARE = 85, 81, 76, 77, 54, 38

score = Score(bpm=120, seed=47)


def chord(notes, beat, length, velocity, parts=STRINGS):
    for part, note in zip(parts, notes):
        if note:
            score.add(part, note, beat, length * 1.02, velocity, BOW)


def tune(part, notes, velocity, transpose=0, legato=1.03, shift=0):
    """`(note, beat, length)`, in beats of the whole piece."""
    for note, beat, length in notes:
        score.add(part, pitch(note) + transpose, beat, length * legato, velocity, shift)


def caw(part, beat, high="F#3", low="D3", velocity=92, gap=0.5, transpose=0):
    """« Croa, croa »: a grace note that falls, twice."""
    for step in (0, gap):
        score.add(part, pitch(high) + transpose, beat + step, 0.12, velocity)
        score.add(part, pitch(low) + transpose, beat + step + 0.11, 0.24, velocity - 6)


def run(part, notes, beat, step, velocity, rise=2, length=None):
    for index, note in enumerate(notes):
        score.add(part, note, beat + index * step, length or step * 1.4, velocity + index * rise)


def opening():
    """Beats 0–6: a lone raven, a bird that answers, and the whole orchestra finds its voice."""
    caw("bassoon", 0, velocity=100)
    run("flute", ("A5", "B5", "C#6", "D6"), 1.25, 0.125, 76)
    run("harp", ("D3", "A3", "D4", "F#4", "A4", "D5", "F#5", "A5"), 1.5, 0.0625, 56, length=2)
    theme = [("A4", 2, 0.5), ("D5", 2.5, 0.5), ("F#5", 3, 0.75), ("E5", 3.75, 0.25), ("A5", 4, 2)]
    tune("violins1", theme, 98, shift=BOW, legato=1.1)
    tune("horns", theme, 84, transpose=-12)
    tune("celesta", theme, 78, transpose=12)
    tune("piano", theme, 72)
    chord((None, "F#4", "D4", "A3", "D2"), 2, 2, 84)
    chord((None, "C#5", "G4", "E4", "A2"), 4, 2, 80)
    score.add("timpani", "D2", 2, 1, 76)
    score.add("percussion", TRIANGLE, 2, 1, 70)


def listening():
    """Beats 6–21: she reads. Plucked strings walk under her, a clarinet hums between two sentences."""
    walk = {
        6: ("D2", "A2"),
        8: ("D2", "A2"),
        10: ("B1", "F#2"),
        12: ("G2", "D2"),
        14: ("E2", "B1"),
        16: ("A2", "E2"),
    }
    colour = {6: ("F#4", "A4"), 8: ("F#4", "A4"), 10: ("F#4", "B4"), 12: ("G4", "B4"), 14: ("G4", "B4")}
    for beat, (low, high) in walk.items():
        score.add("pizz_basses", low, beat, 0.7, 72)
        score.add("pizz_cellos", pitch(high) + 12, beat + 1, 0.5, 58)
        for note in colour.get(beat, ("G4", "C#5")):
            score.add("pizz_violas", note, beat + 0.5, 0.4, 50)
            score.add("pizz_violins", note, beat + 1.5, 0.4, 46)
    tune("clarinet", [("F#5", 6, 0.5), ("E5", 6.5, 0.5), ("D5", 7, 1.2)], 74)
    tune("clarinet", [("D5", 11.6, 0.4), ("B4", 12, 0.5), ("G4", 12.5, 0.6)], 60)
    tune("celesta", [("B5", 14.8, 0.3), ("D6", 15.1, 0.8)], 58)
    # « Et puis… »: everyone holds their breath.
    chord((None, "G4", "E4", "C#4", None), 16, 2.6, 46)
    for part in ("violins2", "violas", "cellos"):
        score.swell(part, (15.8, 34), (18, 56), (18.8, 16))
    # The real raven has cried: the bassoon tries.
    caw("bassoon", 21.9, velocity=84)


def storyteller():
    """Beats 21–40: the circle opens onto her; each of the three brings her own key and her own wood."""
    run(
        "harp",
        ("A3", "D4", "E4", "F#4", "A4", "D5", "E5", "F#5", "A5", "D6", "F#6", "A6"),
        21.4,
        0.11,
        52,
        length=2.5,
    )
    entries = (
        (22.8, 6.4, "oboe", 0, ("F#5", "A4", "D4", "A3", "D2"), ("E5", "G4", "C#4", "A3", "A2")),
        (29.2, 5.8, "flute", 2, ("G#5", "B4", "E4", "B3", "E2"), ("F#5", "A4", "D#4", "B3", "B1")),
        (35, 4.9, "clarinet", 4, ("A#5", "C#5", "F#4", "C#4", "F#2"), ("G#5", "B4", "F4", "C#4", "C#2")),
    )
    for beat, length, wood, rise, first, second in entries:
        half = length / 2
        chord(
            tuple(pitch(note) - 12 if part == "violins1" else note for part, note in zip(STRINGS, first)),
            beat,
            half,
            58,
        )
        chord(
            tuple(pitch(note) - 12 if part == "violins1" else note for part, note in zip(STRINGS, second)),
            beat + half,
            half,
            54,
        )
        tune(
            wood,
            [
                ("A5", beat, 0.5),
                ("F#5", beat + 0.5, 0.5),
                ("D5", beat + 1, 0.9),
                ("E5", beat + half, 0.5),
                ("G5", beat + half + 0.5, 1.4),
            ],
            74,
            transpose=rise if wood != "clarinet" else rise - 12,
        )
        score.add("horns", pitch("A3") + rise, beat, length, 50)
        run("celesta", tuple(pitch(note) + rise for note in ("D5", "F#5", "A5", "D6")), beat - 0.4, 0.1, 64)
        for step in range(int(length)):
            score.add("pizz_basses", pitch("D2") + rise, beat + step, 0.5, 56 if step % 2 == 0 else 44)
    for part in STRINGS:
        score.swell(
            part, (22.4, 30), (24, 72), (28.8, 52), (29.6, 76), (34.6, 52), (35.4, 80), (39.4, 60), (40, 34)
        )


def waltz_bar(beat, bass, high, parts=("pizz_basses", "pizz_violas"), velocity=70):
    score.add(parts[0], bass, beat, 0.8, velocity)
    for step in (1, 2):
        for note in high:
            score.add(parts[1], note, beat + step, 0.4, velocity - 14)


def stories():
    """Beats 40–55, the waltz begins: birds, a great fish, a donkey; then the morning of Easter."""
    waltz_bar(40, "D2", ("F#4", "A4"), velocity=78)
    for step, note in enumerate(("A6", "F#6", "A6", "F#6", "B6", "A6")):
        score.add("piccolo", note, 41.6 + step * 0.17, 0.12, 74)
    run("celesta", ("D6", "E6", "F#6", "A6"), 40, 0.12, 66)
    waltz_bar(43, "G2", ("A#4", "D5"), velocity=78)
    run(
        "clarinet",
        ("D5", "C#5", "C5", "B4", "A#4", "A4", "G#4", "G4", "F#4", "F4", "E4", "D4"),
        44.8,
        0.1,
        78,
        rise=0,
    )
    score.add("timpani", "G2", 45.8, 0.4, 72)
    waltz_bar(46, "C2", ("E4", "G4"), velocity=80)
    for step in range(6):
        score.add(
            "percussion",
            WOODBLOCK_HIGH if step % 2 else WOODBLOCK_LOW,
            46 + step * 0.5,
            0.2,
            70 - 14 * (step % 2),
        )
    score.add("bassoon", "G4", 48.3, 0.22, 88)
    score.add("bassoon", "C3", 48.55, 0.4, 92)
    # « Il est vivant ! »: a held breath, then light from the basses up to the violins.
    chord(("A4", "E4", "C#4", "A3", "A2"), 49, 0.9, 56)
    chord(("F#5", "D5", "A4", "F#4", "D2"), 51.6, 3.3, 96)
    dawn = [("A4", 51.6, 0.4), ("D5", 52, 0.5), ("F#5", 52.5, 0.6), ("A5", 53.1, 1.8)]
    tune("horns", dawn, 98, transpose=-12)
    tune("choir_high", dawn, 88, shift=BOW)
    tune("violins1", dawn, 90, transpose=12, shift=BOW, legato=1.1)
    for note in ("D3", "A3", "F#4"):
        score.add("choir_low", note, 51.6, 3.3, 76, BOW)
    run(
        "harp",
        ("D3", "F#3", "A3", "D4", "F#4", "A4", "D5", "F#5", "A5", "D6", "F#6", "A6"),
        51.5,
        0.09,
        58,
        length=3,
    )
    score.add("timpani", "D2", 51.6, 2, 78)
    score.add("piano", "D2", 51.6, 3, 76)
    for part in STRINGS:
        score.swell(part, (48.9, 40), (50, 52), (51.4, 34), (53.4, 116), (55, 60))
    for part in ("choir_high", "choir_low"):
        score.swell(part, (51, 40), (53.4, 112), (55.2, 24))


def england(beat):
    waltz_bar(beat, "D2", ("F#4", "A4"))
    tune(
        "piccolo",
        [("A5", beat, 0.25), ("B5", beat + 0.25, 0.25), ("C#6", beat + 0.5, 0.25), ("D6", beat + 0.75, 0.6)],
        70,
    )
    for step in (0, 1, 1.5, 2, 2.25, 2.5, 2.75):
        score.add("percussion", SNARE, beat + step, 0.1, 54)
    caw("trumpet", beat + 2.35, "F#5", "D5", 84, 0.32)


def france(beat):
    waltz_bar(beat, "D2", ("F#4", "A4"), ("pizz_basses", "accordion"))
    tune(
        "accordion",
        [
            ("F#5", beat, 0.5),
            ("G5", beat + 0.5, 0.25),
            ("F#5", beat + 0.75, 0.25),
            ("E5", beat + 1, 0.5),
            ("D5", beat + 1.5, 0.6),
        ],
        78,
    )
    caw("accordion", beat + 2.35, "F#5", "D5", 92, 0.32)


def spain(beat):
    for step, notes in (
        (0, ("E3", "B3", "E4", "G#4", "B4")),
        (1, ("F3", "C4", "F4", "A4", "C5")),
        (2, ("E3", "B3", "E4", "G#4", "B4")),
    ):
        for index, note in enumerate(notes):
            score.add("guitar", note, beat + step + index * 0.03, 0.9, 88)
    for step in (0, 0.5, 0.67, 0.83, 1, 1.5, 1.67, 1.83, 2, 2.5):
        score.add("percussion", CASTANETS, beat + step, 0.1, 74)
    score.add("pizz_basses", "E2", beat, 0.8, 74)
    caw("trumpet", beat + 2.35, "F5", "E5", 88, 0.32)


def germany(beat):
    score.add("tuba", "A2", beat, 0.6, 92)
    for step in (1, 2):
        for note in ("C#4", "E4", "A4"):
            score.add("accordion", note, beat + step, 0.35, 76)
    tune("clarinet", [("E5", beat, 0.5), ("C#5", beat + 0.5, 0.5), ("A4", beat + 1, 0.8)], 74)
    caw("tuba", beat + 2.35, "C#3", "A2", 100, 0.32)


def italy(beat):
    waltz_bar(beat, "D2", ("F#4", "A4"), ("pizz_basses", "guitar"))
    # A mandolin trembles.
    for step in range(16):
        score.add(
            "steel_guitar", "A5" if step < 6 else "F#5", beat + step * 0.125, 0.12, 70 + 8 * (step % 2 == 0)
        )
    for step in (0, 1, 1.67, 2):
        score.add("percussion", TAMBOURINE, beat + step, 0.1, 62)
    for step in (0, 0.32):
        for index in range(3):
            score.add("steel_guitar", ("A5", "F#5", "F#5")[index], beat + 2.35 + step + index * 0.08, 0.1, 92)


def brazil(beat):
    for step, bass in ((0, "G2"), (1.5, "D3")):
        score.add("guitar", bass, beat + step, 1, 84)
    for step in (0.5, 1, 1.75, 2.5):
        for note in ("F#4", "A4", "B4", "D5"):
            score.add("guitar", note, beat + step, 0.4, 70)
    tune("flute", [("D6", beat, 0.75), ("B5", beat + 0.75, 0.5), ("A5", beat + 1.25, 0.9)], 72)
    caw("flute", beat + 2.35, "B5", "F#5", 90, 0.32)


def netherlands(beat):
    for step, notes in ((0, ("A2", "E3")), (1, ("C#4", "G4")), (2, ("C#4", "G4"))):
        for note in notes:
            score.add("street_organ", note, beat + step, 0.45, 80)
    for step, note in enumerate(("E6", "C#6", "A5", "E6", "C#6", "A5", "G5", "A5")):
        score.add("glockenspiel", note, beat + step * 0.28, 0.6, 72)
        score.add("street_organ", pitch(note) - 12, beat + step * 0.28, 0.24, 74)
    caw("street_organ", beat + 2.35, "G5", "E5", 94, 0.32)


def seven_accents():
    """Beats 55–73: six bars, six languages; the seventh was the one of the story."""
    for index, country in enumerate(
        (france if ENGLISH else england, spain, germany, italy, brazil, netherlands)
    ):
        country(55 + 3 * index)


def all_ravens():
    """Beats 73–79: everybody cries at once, and it holds together."""
    for beat, bass, notes in ((73, "A#1", ("A#4", "F4", "D4", "A#3")), (76, "C2", ("C5", "G4", "E4", "C4"))):
        chord((*notes, bass), beat, 2.9, 92)
        score.add("tuba", pitch(bass) + 12, beat, 0.8, 92)
        score.add("timpani", bass if bass != "A#1" else "A#2", beat, 1, 80)
        for step in (1, 2):
            for note in notes[1:]:
                score.add("accordion", pitch(note) + 12, beat + step, 0.4, 76)
            score.add("percussion", TAMBOURINE, beat + step, 0.1, 70)
    up = ("bassoon", "tuba", "clarinet", "horns", "trumpet", "flute", "piccolo", "glockenspiel")
    lift = (0, 0, 24, 12, 24, 36, 36, 36)
    for index, (part, rise) in enumerate(zip(up, lift)):
        caw(part, 73.2 + index * 0.33, "D3", "A#2", 84, 0.36, rise)
        if index < 6:
            caw(part, 76.1 + index * 0.33, "E3", "C3", 88, 0.36, rise)
    for part in STRINGS:
        score.swell(part, (73, 60), (76, 90), (78.8, 122))


def question():
    """Beats 79–85: she asks. One chord, a harp, and room for an answer."""
    chord(("A4", "E4", "C#4", "G3", "A2"), 79.1, 4.6, 48)
    for part in STRINGS:
        score.swell(part, (79, 46), (80, 40), (83.6, 24))
    run("harp", ("A3", "C#4", "E4", "G4", "B4", "C#5"), 83, 0.16, 54, length=1.5)
    for step in range(10):
        score.add("timpani", "A2", 83.6 + step * 0.14, 0.2, 24 + step * 4)


def answer():
    """Beats 85–95: Strobi lands, tries his own « croa », and everyone laughs with him."""
    theme = [("A4", 85, 0.5), ("D5", 85.5, 0.5), ("F#5", 86, 0.5)]
    tune("violins1", theme, 94, transpose=12, shift=BOW)
    tune("piano", theme, 76)
    tune("horns", theme, 84)
    chord((None, "F#5", "D4", "A3", "D2"), 85, 1.6, 90)
    score.add("timpani", "D2", 85, 1, 84)
    score.add("percussion", TRIANGLE, 85, 1, 74)
    caw("bassoon", 87.15, velocity=104, gap=0.45)
    tune("violins1", [("E5", 88.5, 0.5), ("A5", 89, 2.6)], 92, transpose=12, shift=BOW, legato=1.1)
    tune("flute", [("E6", 88.5, 0.5), ("A6", 89, 2.4)], 70)
    chord((None, "B4", "G4", "D4", "G2"), 88.5, 1.5, 84)
    chord((None, "C#5", "G4", "E4", "A2"), 90, 1, 82)
    chord(("A5", "F#5", "D5", "A3", "D2"), 91, 3.4, 88)
    for part, note in (
        ("horns", "A3"),
        ("horns", "F#4"),
        ("choir_low", "D4"),
        ("choir_high", "A4"),
        ("choir_high", "D5"),
    ):
        score.add(part, note, 91, 3.2, 70, BOW)
    run("harp", ("D3", "A3", "D4", "F#4", "A4", "D5", "F#5", "A5", "D6"), 91, 0.1, 58, length=3)
    score.add("piano", "D2", 91, 3.5, 62)
    # The last word is the raven's.
    caw("bassoon", 93, velocity=74, gap=0.4)
    score.add("pizz_basses", "D2", 94, 0.5, 78)
    score.add("celesta", "D6", 94, 1, 66)
    for part in STRINGS:
        score.swell(part, (84.8, 92), (86.6, 84), (87, 50), (88.4, 60), (90, 96), (92, 84), (94.6, 18))
    for part in ("choir_high", "choir_low", "horns"):
        score.swell(part, (85, 90), (87, 70), (90.8, 60), (92, 82), (94.4, 16))


opening()
listening()
storyteller()
stories()
seven_accents()
all_ravens()
question()
answer()

if __name__ == "__main__":
    main(score, seconds=48)
