"""Makes the files that tell the children's stories aloud (ADR-0137). See README.md."""
import argparse, hashlib, json, re, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

VOICE = -16.2  # LUFS: every voice is brought here, and the sounds are set under it
UNDER_VOICE = {'m': 5, 'a': 19.2, 'e': 11}  # music, ambience (place), effect (noise)
HIGHEST = {'m': 0, 'a': -14.2, 'e': -13}  # peak in dB: a single drop or pebble must not startle
FILE_PEAK = -1.5  # a player can only turn a file down, so each is written nearly as loud as it goes
TAGS = re.compile(r'\[[a-zA-Z ,]+\] ?')
MARKS = re.compile(r'\{([a-z0-9-]+)\}')
HARD = re.compile(r'</?sensible>')
FIXED_MARKS = re.compile(r'start|end|(end-)?page-\d+')
HEAD = {'format': 'bible-strong-kids', 'version': 1}


def spoken(text):
    """What the voice says of a page: without directions nor marks."""
    return TAGS.sub('', MARKS.sub('', text))


def app_pages(folder):
    """Every story of one language as the app shows it: {id: [page with its <sensible> marks]}."""
    stories = {}
    for file in sorted(folder.glob('*.txt')):
        for block in re.split(r'(?m)^# ', file.read_text())[1:]:
            name, *lines = block.split('\n')
            stories[name.strip()] = [line[3:].strip() for line in lines if line.startswith('P: ')]
    return stories


def words_said(pages, alignment, story=''):
    """[[word, start, end]] of each page, from the time of each character."""
    said = ''.join(c for part in alignment for c in part['characters'])
    starts = [t for part in alignment for t in part['character_start_times_seconds']]
    ends = [t for part in alignment for t in part['character_end_times_seconds']]
    result, at = [], 0
    for page in pages:
        words = []
        for word in spoken(page).split():
            while True:
                found = said.find(word, at)
                assert found >= 0, (story, word)
                if said.rfind('[', 0, found) <= said.rfind(']', 0, found):
                    break
                at = said.find(']', found) + 1  # a word inside a direction is not said
            at = found + len(word)
            words.append([word, starts[found], ends[at - 1]])
        result.append(words)
    return result


def marks_of(pages, words, silences):
    """`{name}` before a word falls on it; after a word, in the real silence that follows."""
    marks = {}
    for page, timed in zip(pages, words):
        for index, raw in enumerate(TAGS.sub('', page).split()):
            for name in MARKS.findall(raw):
                assert name not in marks, f'mark {name} twice'
                if re.match(r'(\{[a-z0-9-]+\})*$', raw[:raw.index('{' + name + '}')]):
                    marks[name] = timed[index][1]
                    continue
                # French sets « ! » and « » » apart: the silence has begun when they pass.
                last = next(end for word, _, end in reversed(timed[:index + 1]) if re.search(r'\w', word))
                end = timed[index][2]
                quiet = next((a for a, b in silences if b > last + 0.1 and a >= last and a < end + 0.6), None)
                marks[name] = end if quiet is None else quiet + 0.04
    return {name: round(at, 2) for name, at in marks.items()}


def hard_ranges(pages, words):
    """The passages between <sensible> marks, from their first word to the next one said."""
    ranges = []
    for page, timed in zip(pages, words):
        inside, index, start = False, 0, 0
        for piece in re.split(r'(</?sensible>)', page):
            if piece == '<sensible>':
                start = index
            elif piece == '</sensible>':
                begin = timed[start][1]
                end = timed[index][1] if index < len(timed) else timed[-1][2]
                ranges.append([round(begin, 2), round(end, 2)])
            else:
                index += len(piece.split())
        assert index == len(timed), page
    return ranges


def ffmpeg(*arguments, **options):
    return subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-y', *map(str, arguments)], capture_output=True, **options)


def silences_of(file):
    log = ffmpeg('-i', file, '-af', 'silencedetect=n=-38dB:d=0.18', '-f', 'null', '-', text=True).stderr
    starts, ends = (re.findall(rf'silence_{x}: (-?[\d.]+)', log) for x in ('start', 'end'))
    return [(float(a), float(b)) for a, b in zip(starts, ends)]


def loudness(file, short=False):
    log = ffmpeg('-i', file, '-af', ('apad=whole_dur=4,' if short else '') + 'ebur128=peak=true', '-f', 'null', '-', text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', log)[-1]), float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS', log)[-1])


def wave(file):
    raw = ffmpeg('-v', 'error', '-i', file, '-ac', '1', '-ar', '44100', '-f', 'f32le', '-').stdout
    return np.frombuffer(raw, np.float32)


def make_sound(name, raw, out, bounds, clip, folder):
    """No silence around it, heard on a phone, a soft end. Returns its length and level."""
    kind, samples = name[0], wave(raw)
    level = 20 * np.log10(np.sqrt((samples[:len(samples) // 441 * 441].reshape(-1, 441) ** 2).mean(1)) + 1e-7)
    heard = np.flatnonzero(level > level.max() - (22 if kind == 'e' else 30))
    # Silence before an effect makes it late; around a loop, it makes a hole.
    start, end = bounds or (max(0, heard[0] - 2) / 100, len(samples) / 44100 if kind == 'e' else (heard[-1] + 1) / 100)
    # A phone gives almost nothing under 300 Hz: too low a sound trades its bass for the rest.
    power = np.abs(np.fft.rfft(samples)) ** 2
    audible = 10 * np.log10(power[np.fft.rfftfreq(len(samples), 1 / 44100) > 300].sum() / power.sum())
    filters = [f'atrim={start}:{end}', 'asetpts=PTS-STARTPTS']
    if kind != 'm' and audible < -5:
        filters.append('highpass=f=300,highpass=f=300' if audible < -14 else 'bass=g=-14:f=280')
    if kind == 'e':
        still_loud = level[int(end * 100) - 30:int(end * 100)].max() > level.max() - 16
        fade = min(1.5, (end - start) / 3) if still_loud else 0.15
        filters.append(f'afade=t=out:st={end - start - fade}:d={fade}')
    made = folder / f'{name}.wav'
    ffmpeg('-i', raw, '-af', ','.join(filters), '-c:a', 'pcm_f32le', made, check=True)

    def settle(file):
        lufs, peak = loudness(file, short=True)
        wanted = VOICE - UNDER_VOICE[kind] - lufs
        gain = min(wanted, HIGHEST[kind] - peak)
        return gain, wanted - gain, peak

    gain, missing, peak = settle(made)
    if kind == 'a' and missing > 3:
        # One crackle or step above the others would keep the place itself from being heard.
        clip = min(missing, 10)
    if clip:
        ceiling = max(10 ** ((peak - clip) / 20), 0.0625)
        clipped = folder / f'{name}.clipped.wav'
        ffmpeg('-i', made, '-af', f'alimiter=limit={ceiling:.4f}:level=false', '-c:a', 'pcm_f32le', clipped, check=True)
        made = clipped
        gain, missing, peak = settle(made)
    raised = min(FILE_PEAK - peak, 40)
    ffmpeg('-i', made, '-af', f'volume={raised}dB', '-map_metadata', '-1', '-b:a', '112k', out, check=True)
    if audible < -5 or missing > 9:
        print(f'  {name}: {audible:+.0f} dB above 300 Hz, {missing:.1f} dB quieter than meant')
    return {'seconds': round(end - start, 2), 'db': round(gain - raised, 1)}


def digest(*parts):
    total = hashlib.sha256()
    for part in parts:
        total.update(part if isinstance(part, bytes) else json.dumps(part, sort_keys=True).encode())
    return total.hexdigest()[:12]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', type=Path, required=True, help='scores, texts, voices and raw sounds')
    parser.add_argument('--texts', type=Path, required=True, help='the texts of the app, a folder per language')
    parser.add_argument('--out', type=Path, required=True)
    options = parser.parse_args()
    source, out = options.source, options.out
    keep = out.parent / 'audio-encoded'
    keep.mkdir(parents=True, exist_ok=True)
    recipe = Path(__file__).read_bytes()
    names = json.loads((source / 'sounds.json').read_text())

    def publish(name, made):
        content = made.read_bytes()
        file = out / 'files' / f'{name}.{digest(content)}.mp3'
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(content)
        return [digest(content), len(content)]

    def document(folder, value):
        text = json.dumps(HEAD | value, ensure_ascii=False, separators=(',', ':')).encode()
        file = out / folder / f'{digest(text)}.json'
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(text)
        return {'hash': digest(text), 'bytes': len(text)}

    def cached(name, inputs, make):
        """An encoding costs seconds: it is made again only when what it comes from changes."""
        stem = keep / f'{name.replace("/", "_")}.{digest(*inputs)}'
        file, facts = stem.with_name(stem.name + '.mp3'), stem.with_name(stem.name + '.json')
        if not facts.exists():
            facts.write_text(json.dumps(make(file)))
        return file, json.loads(facts.read_text())

    voices, told = {}, set()
    with tempfile.TemporaryDirectory() as folder, ThreadPoolExecutor(4) as pool:
        for language in sorted(path.name for path in (source / 'voices').iterdir()):
            app = app_pages(options.texts / language)

            def tell(audio):
                story = audio.stem
                pages = (source / 'texts' / language / f'{story}.txt').read_text().strip().split('\n\n')
                shown = [re.sub(r'\s+', ' ', HARD.sub('', page)) for page in app[story]]
                read = [re.sub(r'\s+', ' ', spoken(page)).strip() for page in pages]
                assert read == shown, (language, story, next(p for p in zip(read, shown) if p[0] != p[1]))

                def level(file):
                    lufs, _ = loudness(audio)
                    ffmpeg('-i', audio, '-af', f'volume={VOICE - lufs}dB,alimiter=limit=0.94:level=false', '-ac', '1', '-map_metadata', '-1', '-b:a', '80k', file, check=True)
                    return {'silences': silences_of(audio)}

                file, facts = cached(f'{language}/{story}', [recipe, audio.read_bytes()], level)
                words = words_said(pages, json.loads(audio.with_suffix('.json').read_text()), f'{language}/{story}')
                voice = {
                    'file': publish(f'l/{language}/{story}', file),
                    'seconds': round(words[-1][-1][2] + 0.1, 2),
                    'marks': marks_of(pages, words, facts['silences']),
                    'pages': [[round(page[0][1], 2), round(page[-1][2], 2)] for page in words],
                }
                hard = hard_ranges(app[story], words)
                return story, voice | ({'hard': hard} if hard else {})

            voices[language] = dict(pool.map(tell, sorted((source / 'voices' / language).glob('*.mp3'))))
            told |= voices[language].keys()

        scores = {story: json.loads((source / 'scores' / f'{story}.json').read_text()) for story in sorted(told)}
        used = set()
        for story, score in scores.items():
            layers, noises = score['music'] + score['places'], score['noises']
            used |= {one['sound'] for one in layers + noises if 'sound' in one}
            wanted = {mark for one in layers for mark in (one['from'], one['to'])} | {one['at'] for one in noises}
            for language, stories in voices.items():
                if story in stories:
                    missing = {mark for mark in wanted if not FIXED_MARKS.fullmatch(mark)} - stories[story]['marks'].keys()
                    assert not missing, (language, story, missing)

        def sound(name):
            raw = source / 'raw' / f'{name}.mp3'
            bounds, clip = names[name].get('bounds'), names[name].get('clip', 0)
            file, facts = cached(name, [recipe, raw.read_bytes(), bounds, clip], lambda made: make_sound(name, raw, made, bounds, clip, Path(folder)))
            return name, {'file': publish(f's/{name}', file)} | facts

        sounds = dict(pool.map(sound, sorted(used)))

    pointer = HEAD | {
        'scores': document('scores', {'sounds': sounds, 'scores': scores}),
        'voices': {language: document(f'voices/{language}', {'stories': stories}) for language, stories in voices.items()},
    }
    (out / 'audio.json').write_text(json.dumps(pointer))
    weight = sum(file.stat().st_size for file in out.rglob('*') if file.is_file())
    print({language: len(stories) for language, stories in voices.items()}, len(sounds), 'sounds,', round(weight / 1e6, 1), 'MB')


if __name__ == '__main__':
    main()
