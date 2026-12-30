"""Gives the voices as received (takes/) longer calms, in voices/. See README.md.

The voice itself is never touched, only silence is added, inside a silence it already has: a stretched
voice sounds like a robot. The times of the letters move with the words."""
import argparse, json, re, subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

from build import recordings

RATE = 48000
CALM = {'page': 1.3, 'sentence': 0.8, 'comma': 0.42}  # seconds after each
QUIET, SHORTEST = -30, 0.2  # dB under the loud words, seconds: what counts as a calm of the voice
NEAR = 0.35  # seconds between a calm and its punctuation: the times are close, not exact
FADE = 0.02
TIMES = ('character_start_times_seconds', 'character_end_times_seconds')


def calms(samples):
    """[(from, to)] in seconds, where the voice is silent."""
    power = (samples[:len(samples) // 480 * 480].reshape(-1, 480) ** 2).mean(1)
    levels = 10 * np.log10(power + 1e-9)
    quiet = np.concatenate([[False], levels < np.percentile(levels, 95) + QUIET, [False]])
    edges = np.flatnonzero(quiet[1:] != quiet[:-1]).reshape(-1, 2)
    return [(a / 100, b / 100) for a, b in edges if a and b < len(levels) and b - a >= SHORTEST * 100]


def kind_of(gap):
    """What the signs between two words ask for."""
    if '\n' in gap:
        return 'page'
    if re.search(r'[.!?…]', gap):
        return 'sentence'
    return 'comma' if re.search(r'[,;:]', gap) else None


def additions(alignment, found):
    """[(calm, seconds of silence to add)], for the calms that fall on a sign of the text."""
    letters = [letter for part in alignment for letter in zip(part['characters'], *(part[key] for key in TIMES))]
    text = ''.join(letter for letter, _, _ in letters)
    said = re.sub(r'\[[^\]]*\]', lambda tag: '\0' * len(tag[0]), text)
    heard = [index for index, letter in enumerate(said) if letter.isalnum()]
    starts = np.array([letters[index][1] for index in heard])
    added = []
    for calm in found:
        middle = sum(calm) / 2
        after = int(np.searchsorted(starts, middle))
        gaps = [
            said[heard[one - 1] + 1:heard[one]]
            for one in range(max(1, after - 3), min(len(heard), after + 4))
            if starts[one - 1] - NEAR < middle < starts[one] + NEAR
        ]
        kinds = [kind for kind in CALM if kind in map(kind_of, gaps)]
        more = CALM[kinds[0]] - (calm[1] - calm[0]) if kinds else 0
        if more > 0.03:
            added.append((calm, more))
    return added


def quietest(samples, begin, end):
    size = int(0.03 * RATE)
    power = np.convolve(samples[begin:end].astype(float) ** 2, np.ones(size), 'valid')
    return begin + size // 2 + int(power.argmin())


def lengthen(samples, added):
    """The voice with its silences, and [(cut, seconds added)]."""
    samples, pieces, moves, at = samples.copy(), [], [], 0
    for (begin, end), more in added:
        cut = quietest(samples, int(begin * RATE), int(end * RATE))
        fade = min(int(FADE * RATE), cut - at, len(samples) - cut)
        slope = np.linspace(0, 1, fade, dtype=np.float32) ** 2
        samples[cut - fade:cut] *= slope[::-1]
        samples[cut:cut + fade] *= slope
        pieces += [samples[at:cut], np.zeros(int(more * RATE), np.float32)]
        moves.append((cut / RATE, int(more * RATE) / RATE))
        at = cut
    return np.concatenate([*pieces, samples[at:]]), moves


def moved(alignment, moves):
    cuts, sums = [cut for cut, _ in moves], np.cumsum([0, *(more for _, more in moves)])
    later = lambda time: round(float(time + sums[np.searchsorted(cuts, time, side='right')]), 3)
    return [part | {key: [later(time) for time in part[key]] for key in TIMES} for part in alignment]


def pause(take, folder):
    raw = ['-f', 'f32le', '-ar', str(RATE), '-ac', '1']
    read = subprocess.run(['ffmpeg', '-v', 'error', '-i', take, *raw, '-'], capture_output=True, check=True).stdout
    samples, alignment = np.frombuffer(read, np.float32), json.loads(take.with_suffix('.json').read_text())
    longer, moves = lengthen(samples, additions(alignment, calms(samples)))
    made = folder / f'{take.stem}.flac'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *raw, '-i', '-', '-sample_fmt', 's16', made], input=longer.tobytes(), check=True)
    made.with_suffix('.json').write_text(json.dumps(moved(alignment, moves)))
    made.with_suffix('.heard.json').unlink(missing_ok=True)
    return f'{take.stem}: {len(samples) / RATE:.0f} s, then {len(longer) / RATE:.0f} s'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('language')
    parser.add_argument('--source', type=Path, required=True, help='the workshop')
    options = parser.parse_args()
    folder = options.source / 'voices' / options.language
    folder.mkdir(parents=True, exist_ok=True)
    takes = [take for take in recordings(options.source / 'takes' / options.language) if not (folder / f'{take.stem}.flac').exists()]
    with ThreadPoolExecutor(4) as pool:
        for line in pool.map(lambda take: pause(take, folder), takes):
            print(line)


if __name__ == '__main__':
    main()
