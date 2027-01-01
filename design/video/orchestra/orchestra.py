"""Plays a score with sampled orchestral instruments and mixes it as one hall recording.

A score is a list of notes per part. Each part is rendered alone, so that it gets its own seat,
its own share of the hall and its own swells. See README.md for the sample libraries.
"""

import argparse
import random
import re
import subprocess
import tempfile
import wave
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path

import mido
import numpy as np

SAMPLE_RATE = 48000
TICKS_PER_BEAT = 480
# FluidSynth starts a little late, so that a bow which starts before beat 0 is not cut.
LEAD_IN_BEATS = 0.25
SEMITONES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


@dataclass(frozen=True)
class Seat:
    """Where a part sits, and which preset of MuseScore General plays it."""

    level: float  # dB, when the part plays
    pan: float  # -1 left, 1 right
    hall: float  # share of reverberation
    low_cut: int  # Hz
    bank: int = 0
    program: int = 0
    high_shelf: tuple[int, int] | None = None  # Hz, dB
    channel: int = 0  # 9 for the percussion, where each note is another instrument


SEATS = {
    "piano": Seat(-19, 0.0, 0.16, 45, high_shelf=(5000, 1)),
    "violins1": Seat(-22.5, -0.45, 0.42, 180, 20, 49, (6000, -2)),
    "violins2": Seat(-26, -0.2, 0.42, 180, 25, 49, (6000, -2)),
    "violas": Seat(-26, 0.2, 0.42, 130, 30, 49),
    "cellos": Seat(-25, 0.42, 0.38, 70, 40, 49),
    "basses": Seat(-26, 0.5, 0.3, 35, 50, 49),
    "pizz_violins": Seat(-27, -0.4, 0.34, 180, 20, 45),
    "pizz_violas": Seat(-27, 0.2, 0.34, 150, 30, 45),
    "pizz_cellos": Seat(-26, 0.4, 0.3, 70, 40, 45),
    "pizz_basses": Seat(-23.5, 0.35, 0.24, 38, 50, 45),
    "solo_cello": Seat(-19.5, 0.22, 0.3, 65, 0, 42, (5000, -1)),
    "flute": Seat(-25, -0.12, 0.44, 250, 0, 73),
    "clarinet": Seat(-24, 0.1, 0.4, 150, 0, 71),
    "oboe": Seat(-24, -0.05, 0.4, 220, 0, 68, (4000, -2)),
    "horns": Seat(-23.5, -0.3, 0.5, 90, 0, 60, (3000, -3)),
    "harp": Seat(-25, -0.55, 0.36, 90, 0, 46),
    "timpani": Seat(-26, 0.1, 0.45, 40, 0, 47),
    "choir_high": Seat(-23, -0.12, 0.6, 180, 0, 52, (5000, -2)),
    "choir_low": Seat(-24.5, 0.12, 0.58, 90, 0, 52, (5000, -2)),
    "organ": Seat(-28, 0.0, 0.5, 40, 0, 19, (4000, -3)),
    "marimba": Seat(-24.5, -0.25, 0.24, 90, 0, 12),
    "celesta": Seat(-26.5, 0.35, 0.4, 250, 0, 8),
    "bassoon": Seat(-22, 0.14, 0.34, 70, 0, 70, (4000, -2)),
    "piccolo": Seat(-29, -0.15, 0.42, 400, 0, 72, (6000, -4)),
    "tuba": Seat(-23, 0.3, 0.34, 38, 0, 58),
    "trumpet": Seat(-26, 0.18, 0.44, 160, 0, 56, (5000, -3)),
    "accordion": Seat(-25.5, -0.2, 0.3, 120, 0, 21, (5000, -3)),
    "guitar": Seat(-22.5, -0.28, 0.26, 80, 0, 24),
    "steel_guitar": Seat(-26, 0.26, 0.28, 160, 0, 25),
    "street_organ": Seat(-27, 0.2, 0.32, 160, 0, 20, (5000, -4)),
    "glockenspiel": Seat(-29, 0.38, 0.42, 400, 0, 9, (6000, -4)),
    "percussion": Seat(-27, -0.1, 0.36, 60, channel=9),
}


def pitch(note):
    """MIDI number of a note such as « F#4 »; a number is returned as it is."""
    if isinstance(note, int):
        return note
    sharp = note[1] == "#"
    return SEMITONES[note[0]] + sharp + 12 * (int(note[1 + sharp :]) + 1)


class Score:
    """Notes in beats. Timing and strength vary a little from note to note, as players do."""

    def __init__(self, bpm, seed):
        self.bpm = bpm
        self.random = random.Random(seed)
        self.notes = {part: [] for part in SEATS}
        self.swells = {part: [] for part in SEATS}

    def add(self, part, note, beat, length, velocity, shift=0):
        start = max(0, beat + self.random.gauss(0, 0.012) + shift)
        strength = int(velocity + self.random.gauss(0, 3))
        self.notes[part].append((start, length, pitch(note), max(1, min(127, strength))))

    def melody(self, part, bar, phrase, velocity, transpose=0, legato=1.04, shift=0):
        """Plays `(note, beat in the bar, length)`; a five-note phrase leans on its peak."""
        for index, (note, beat, length) in enumerate(phrase):
            if len(phrase) == 5:
                accent = (0, 4, 9, -3, 7)[index]
            else:
                accent = 4 * (length >= 1)
            self.add(part, pitch(note) + transpose, bar * 4 + beat, length * legato, velocity + accent, shift)

    def swell(self, part, *points):
        """Expression curve: `(beat, 0–127)` points, joined smoothly."""
        self.swells[part] += points


def write_midi(score, part, path):
    seat = SEATS[part]
    events = []
    for start, length, number, velocity in score.notes[part]:
        on = mido.Message("note_on", note=number, velocity=velocity)
        off = mido.Message("note_off", note=number)
        events += [(start + LEAD_IN_BEATS, 2, on), (start + length + LEAD_IN_BEATS, 1, off)]
    points = sorted(score.swells[part])
    if points:
        end = max(start + length for start, length, _, _ in score.notes[part])
        beats = np.arange(0, end + 1, 0.125)
        for beat, value in zip(beats, smooth_curve(points, beats)):
            control = mido.Message("control_change", control=11, value=int(np.clip(value, 1, 127)))
            events.append((beat + LEAD_IN_BEATS, 0, control))

    track = mido.MidiTrack()
    track.append(mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(score.bpm)))
    track.append(mido.Message("control_change", control=0, value=seat.bank, channel=seat.channel))
    track.append(mido.Message("program_change", program=seat.program, channel=seat.channel))
    track.append(mido.Message("control_change", control=7, value=110, channel=seat.channel))
    now = 0
    for beat, _, message in sorted(events, key=lambda event: event[:2]):
        tick = int(beat * TICKS_PER_BEAT)
        track.append(message.copy(time=tick - now, channel=seat.channel))
        now = tick
    midi = mido.MidiFile(ticks_per_beat=TICKS_PER_BEAT)
    midi.tracks.append(track)
    midi.save(path)


def smooth_curve(points, beats):
    positions, values = np.array(points, dtype=float).T
    index = np.clip(np.searchsorted(positions, beats, "right") - 1, 0, len(points) - 2)
    span = np.maximum(positions[index + 1] - positions[index], 1e-6)
    ratio = np.clip((beats - positions[index]) / span, 0, 1)
    ratio = ratio * ratio * (3 - 2 * ratio)
    return values[index] * (1 - ratio) + values[index + 1] * ratio


def decode(path):
    command = ["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SAMPLE_RATE), "-"]
    raw = subprocess.run(command, capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").reshape(-1, 2)


def play_part(score, part, soundfont, length, folder):
    midi, audio = folder / f"{part}.mid", folder / f"{part}.wav"
    write_midi(score, part, midi)
    options = ["-ni", "-q", "-g", "0.5", "-R", "0", "-C", "0", "-r", str(SAMPLE_RATE)]
    bank_select = ["-o", "synth.midi-bank-select=gs"]
    subprocess.run(
        ["fluidsynth", *options, *bank_select, "-F", audio, soundfont, midi], capture_output=True, check=True
    )
    sound = decode(audio)[int(LEAD_IN_BEATS * 60 / score.bpm * SAMPLE_RATE) :][:length]
    return np.pad(sound, ((0, length - len(sound)), (0, 0)))


def play_piano(score, samples, length):
    """Plays the Salamander piano. The pedal is lifted at every bar, and held on the last one."""
    layers = {48: "piano-velocity5", 64: "piano-velocity8", 82: "piano-velocity11", 127: "piano-velocity13"}
    bank = {}
    for limit, name in layers.items():
        bank[limit] = {}
        for path in sorted((samples / name).rglob("*.ogg")):
            found = re.match(r"([A-G]#?\d)v", path.name)
            if found:
                bank[limit][pitch(found[1])] = path
        if not bank[limit]:
            raise SystemExit(f"No piano sample in {samples / name}: see README.md")
    beat_length = 60 / score.bpm
    notes = sorted(score.notes["piano"])
    last_bar = max((int(start // 4) for start, *_ in notes), default=0)
    sound = np.zeros((length, 2), np.float32)
    decoded = {}
    for start, held, number, velocity in notes:
        limit = min(layer for layer in bank if velocity <= layer)
        nearest = min(bank[limit], key=lambda sampled: abs(sampled - number))
        if (limit, nearest) not in decoded:
            decoded[limit, nearest] = decode(bank[limit][nearest])
        source = decoded[limit, nearest]
        ratio = 2 ** ((number - nearest) / 12)
        size = min(int(len(source) / ratio) - 2, 7 * SAMPLE_RATE)
        positions = np.arange(size) * ratio
        index = positions.astype(int)
        between = (positions - index)[:, None].astype(np.float32)
        note = source[index] * (1 - between) + source[index + 1] * between
        bar = int(start // 4)
        if bar < last_bar:
            lifted = int((max(start + held, (bar + 1) * 4) + 0.05 - start) * beat_length * SAMPLE_RATE)
            if lifted < size:
                note[lifted:] *= np.exp(-np.arange(size - lifted) / (SAMPLE_RATE * 0.16))[:, None]
        first = int(start * beat_length * SAMPLE_RATE)
        size = min(size, length - first)
        sound[first : first + size] += note[:size] * (velocity / 80) ** 1.1
    return sound


def equalise(sound, low_cut=None, high_cut=None, high_shelf=None):
    spectrum = np.fft.rfft(sound, axis=0)
    frequencies = np.maximum(np.fft.rfftfreq(len(sound), 1 / SAMPLE_RATE), 1)
    gain = np.ones_like(frequencies)
    if low_cut:
        gain /= np.sqrt(1 + (low_cut / frequencies) ** 4)
    if high_cut:
        gain /= np.sqrt(1 + (frequencies / high_cut) ** 4)
    if high_shelf:
        corner, decibels = high_shelf
        gain *= 10 ** (decibels / 20 / (1 + (corner / frequencies) ** 2))
    return np.fft.irfft(spectrum * gain[:, None], len(sound), axis=0).astype(np.float32)


def seat_part(sound, seat, width):
    middle = sound.mean(1)
    side = (sound[:, 0] - sound[:, 1]) / 2 * width
    angle = (seat.pan + 1) * np.pi / 4
    left = middle * np.cos(angle) * np.sqrt(2) + side
    right = middle * np.sin(angle) * np.sqrt(2) - side
    return np.stack([left, right], 1).astype(np.float32)


def playing_level(sound):
    """Level of a part while it plays: its rests do not count."""
    windows = np.sqrt((sound**2).mean(1)[: len(sound) // 4800 * 4800].reshape(-1, 4800).mean(1))
    heard = windows[windows > windows.max() * 0.15]
    return np.sqrt((heard**2).mean()) if len(heard) else 1


def hall_response(seconds=2.3, pre_delay=0.022):
    """A concert hall made of decaying noise: the higher the band, the shorter its tail."""
    noise = np.random.default_rng(5)
    size = int(seconds * 1.3 * SAMPLE_RATE)
    time = np.arange(size) / SAMPLE_RATE
    frequencies = np.maximum(np.fft.rfftfreq(size, 1 / SAMPLE_RATE), 1)
    bands = ((60, 250, 1.05), (250, 1000, 1), (1000, 3000, 0.8), (3000, 7000, 0.5), (7000, 14000, 0.28))
    response = np.zeros((size, 2), np.float32)
    for channel in (0, 1):
        spectrum = np.fft.rfft(noise.standard_normal(size))
        for low, high, tail in bands:
            distance = np.log(frequencies / (low * high) ** 0.5) / (np.log(high / low) / 2.2)
            band = np.fft.irfft(spectrum * np.exp(-0.5 * distance**2), size)
            band /= np.sqrt((band**2).mean())
            strength = 1 if low < 3000 else 0.5
            response[:, channel] += band * np.exp(-6.9 * time / (seconds * tail)) * strength
        response[:, channel] *= np.minimum(1, time / 0.035)
        for _ in range(14):  # first reflections
            delay = int(noise.uniform(0.006, 0.07) * SAMPLE_RATE)
            sign = noise.choice([-1, 1])
            response[delay, channel] += sign * noise.uniform(4, 9) * np.exp(-delay / SAMPLE_RATE / 0.04)
    response = np.pad(response, ((int(pre_delay * SAMPLE_RATE), 0), (0, 0)))
    return response / np.sqrt((response**2).sum(0).mean())


def convolve(sound, response):
    size = 1 << int(np.ceil(np.log2(len(sound) + len(response))))
    spectrum = np.fft.rfft(sound, size, axis=0) * np.fft.rfft(response, size, axis=0)
    return np.fft.irfft(spectrum, size, axis=0)[: len(sound)].astype(np.float32)


def compress(sound, threshold=-17, ratio=1.8):
    window = np.hanning(int(0.2 * SAMPLE_RATE))
    envelope = np.sqrt(np.convolve((sound**2).mean(1), window / window.sum(), "same") + 1e-9)
    reduction = np.maximum(0, 20 * np.log10(envelope) - threshold) * (1 - 1 / ratio)
    return sound * 10 ** (-reduction / 20)[:, None]


def perform(score, soundfont, samples, seconds):
    length = int(seconds * SAMPLE_RATE)
    parts = [part for part in SEATS if score.notes[part]]
    with tempfile.TemporaryDirectory() as folder, ThreadPoolExecutor(3) as pool:
        played = {
            part: pool.submit(play_part, score, part, soundfont, length, Path(folder))
            for part in parts
            if part != "piano"
        }
        sounds = {part: job.result() for part, job in played.items()}
    if "piano" in parts:
        sounds["piano"] = play_piano(score, samples, length)

    dry = np.zeros((length, 2), np.float32)
    sent = np.zeros((length, 2), np.float32)
    for part, sound in sounds.items():
        seat = SEATS[part]
        sound = equalise(sound, low_cut=seat.low_cut, high_shelf=seat.high_shelf)
        sound *= 10 ** (seat.level / 20) / playing_level(sound)
        sound = seat_part(sound, seat, width=0.9 if part == "piano" else 0.7)
        dry += sound * (1 - seat.hall * 0.45)
        sent += sound * seat.hall
    mix = dry + equalise(convolve(sent, hall_response()), 160, 9000) * 0.95
    mix = compress(mix * 10 ** (4 / 20))
    mix = np.tanh(mix / np.abs(mix).max() * 1.15) / np.tanh(1.15) * 0.84
    fade = int(1.2 * SAMPLE_RATE)
    mix[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 2
    return mix


def save(path, sound):
    samples = (np.clip(sound, -1, 1) * 8388607).astype("<i4")
    with wave.open(str(path), "wb") as output:
        output.setnchannels(2)
        output.setsampwidth(3)
        output.setframerate(SAMPLE_RATE)
        output.writeframes(samples.view(np.uint8).reshape(-1, 4)[:, :3].tobytes())


def main(score, seconds):
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path, help="WAV file to write")
    parser.add_argument("--piano", type=Path, required=True, help="folder of the Salamander packages")
    parser.add_argument("--soundfont", type=Path, default="/usr/share/sounds/sf2/MuseScore_General_Full.sf2")
    options = parser.parse_args()
    save(options.output, perform(score, options.soundfont, options.piano, seconds))
