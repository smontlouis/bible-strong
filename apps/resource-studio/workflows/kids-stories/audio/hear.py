"""Listens to the voices and notes when each piece of word is heard, as `<story>.heard.json`. See README.md.

ElevenLabs gives the time of each letter, but its times can drift from its own sound by two seconds: a noise
then cuts a word. `build.py` puts the words back where they are heard. Needs onnxruntime and the model folder."""
import argparse, json, subprocess
from pathlib import Path

import numpy as np
import onnxruntime

from build import recordings

RATE, SIZE, HOP, BANDS = 16000, 512, 160, 80
STEP = 0.08  # seconds between two answers of the model
PART, MARGIN = 30, 5  # seconds listened to at once, and heard around them


def filters():
    """The mel bands (Slaney) the model learned with."""
    def hertz(mel):
        return np.where(mel < 15, mel * 200 / 3, 1000 * np.exp((mel - 15) * np.log(6.4) / 27))

    edges = hertz(np.linspace(0, 15 + 27 * np.log(8) / np.log(6.4), BANDS + 2))
    pitch = np.linspace(0, RATE / 2, SIZE // 2 + 1)
    low, middle, high = edges[:-2, None], edges[1:-1, None], edges[2:, None]
    return np.maximum(0, np.minimum((pitch - low) / (middle - low), (high - pitch) / (high - middle))) * 2 / (high - low)


def features(samples, bands, window):
    lifted = np.pad(np.concatenate([samples[:1], samples[1:] - 0.97 * samples[:-1]]), SIZE // 2)
    frames = np.lib.stride_tricks.sliding_window_view(lifted, SIZE)[::HOP] * window
    mel = np.log(bands @ (np.abs(np.fft.rfft(frames, axis=1)) ** 2).T + 2 ** -24)
    return (mel - mel.mean(1, keepdims=True)) / (mel.std(1, ddof=1, keepdims=True) + 1e-5)


def hear(file, model, pieces):
    command = ['ffmpeg', '-v', 'error', '-i', file, '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-']
    samples = np.frombuffer(subprocess.run(command, capture_output=True, check=True).stdout, np.float32).astype(float)
    bands, window, blank = filters(), np.pad(np.hanning(400), 56), len(pieces) - 1
    heard = []
    for begin in range(0, len(samples) // RATE + 1, PART):
        first = max(0, begin - MARGIN)
        part = samples[first * RATE:(begin + PART + MARGIN) * RATE]
        if len(part) < RATE // 2:
            continue
        mel = features(part, bands, window)
        answer = model.run(None, {'audio_signal': mel[None].astype(np.float32), 'length': np.array([mel.shape[1]])})[0][0]
        last = blank
        for index, piece in enumerate(answer.argmax(1)):
            at = first + index * STEP
            if piece not in (last, blank) and begin <= at < begin + PART:
                heard.append([pieces[piece], round(at, 2)])
            last = piece
    return heard


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', type=Path, required=True, help='the workshop')
    parser.add_argument('--model', type=Path, required=True, help='the folder of the model: model.onnx, tokens.txt')
    options = parser.parse_args()
    lines = (options.model / 'tokens.txt').read_text().split('\n')
    pieces = [line.rsplit(' ', 1)[0] for line in lines if line]
    model = onnxruntime.InferenceSession(str(options.model / 'model.onnx'))
    for voice in [voice for folder in sorted(options.source.glob('voices/*')) for voice in recordings(folder)]:
        note = voice.with_suffix('.heard.json')
        if not note.exists():
            note.write_text(json.dumps(hear(voice, model, pieces), ensure_ascii=False))
            print(voice.parent.name, voice.stem)


if __name__ == '__main__':
    main()
