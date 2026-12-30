"""Makes the files that tell the children's stories aloud (ADR-0137). See README.md."""
import argparse, difflib, hashlib, inspect, json, re, subprocess, tempfile, unicodedata
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

VOICE = -16.2  # LUFS: every voice is brought here, and the sounds are set under it
UNDER_VOICE = {'m': 5, 'a': 19.2, 'e': 11}  # music, ambience (place), effect (noise)
HIGHEST = {'m': 0, 'a': -14.2, 'e': -13}  # peak in dB: a single drop or pebble must not startle
FILE_PEAK = -1.5  # a player can only turn a file down, so each is written nearly as loud as it goes
HEARD_LATE = 0.13  # hear.py notes a word a little after it begins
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


def words_of(audio, pages):
    """The words of a voice of the workshop, each at the time it is really heard."""
    said = words_said(pages, json.loads(audio.with_suffix('.json').read_text()), audio.stem)
    return retimed(said, json.loads(audio.with_suffix('.heard.json').read_text()))


def letters(text):
    plain = unicodedata.normalize('NFD', text.lower().replace('œ', 'oe').replace('æ', 'ae'))
    return ''.join(one for one in plain if one.isascii() and one.isalpha())


def retimed(pages, heard):
    """The same words, moved where hear.py heard them: ElevenLabs is at times two seconds away from its own voice."""
    words = [word for page in pages for word in page]
    said = [(index, place, one) for index, word in enumerate(words) for place, one in enumerate(letters(word[0]))]
    noted = [(at, place, one) for piece, at in heard for place, one in enumerate(letters(piece))]
    same = difflib.SequenceMatcher(None, ''.join(one[2] for one in said), ''.join(one[2] for one in noted), autojunk=False)
    gaps = {}
    for block in same.get_matching_blocks():
        for (index, place, _), (at, start, _) in zip(said[block.a:block.a + block.size], noted[block.b:block.b + block.size]):
            if block.size > 3 and place == start == 0:
                gaps[index] = at - HEARD_LATE - words[index][1]
    known, read = sorted(gaps), sum(bool(letters(word)) for word, _, _ in words)  # « ! » is not heard
    assert len(known) > 0.8 * read, f'{len(known)} words heard of {read}: is it the same text?'
    moved, last = [], 0
    for index, (word, start, end) in enumerate(words):
        near = sorted(known, key=lambda one: abs(one - index))[:5]
        gap = float(np.median([gaps[one] for one in near]))
        if abs(gap) < 0.12:  # within what hearing can tell, ElevenLabs is the more precise
            gap = 0
        start, end = start + gap, end + gap
        if abs(gaps.get(index, gap) - gap) > 0.25:  # a word ElevenLabs misplaced alone, or stretched over a silence
            start = words[index][1] + gaps[index]
        start = max(last, start)
        last, end = start, max(start + 0.05, end)
        moved.append([word, start, end])
    rest = iter(moved)
    return [[next(rest) for _ in page] for page in pages]


def quiet(levels, start, end):
    """Just inside the longest calm between two moments: the voice can stop there without cutting a word."""
    first, last = max(0, round(start * 100)), min(len(levels), max(round(end * 100), round(start * 100) + 10))
    span = levels[first:last]
    if not span:
        return len(levels) / 100
    calm, best, since = max(-38, min(span) + 4), (0, 0), None
    for index, level in enumerate([*span, 0]):
        if level <= calm and index < len(span):
            since = index if since is None else since
        elif since is not None:
            best, since = max(best, (index - since, -since)), None
    length, begin = best
    return (first - begin + min(4, length // 2)) / 100


def over(levels):
    """The moment the voice has said everything."""
    return min(len(levels) - 2, max(index for index, level in enumerate(levels) if level > -38) + 4) / 100


def marks_of(pages, words, levels, pauses=()):
    """`{name}` before a word falls on it; after a word, or where the voice waits, in the calm between the two."""
    marks, flat, place = {}, [word for page in words for word in page], 0
    spoken_words = [index for index, (word, _, _) in enumerate(flat) if re.search(r'\w', word)]

    def between(place):
        """The calm between the last word before `place` and the first one from it: « ! » and « » » are not words."""
        before = max((one for one in spoken_words if one < place), default=None)
        after = min((one for one in spoken_words if one >= place), default=None)
        # From the last third of the word before: « Hi-han » has a calm of its own.
        start = 0 if before is None else max((flat[before][1] + 2 * flat[before][2]) / 3, flat[before][2] - 0.25)
        if after is None:
            return over(levels)
        return quiet(levels, start, flat[after][1] + 0.12)

    for page in pages:
        for raw in TAGS.sub('', page).split():
            for name in MARKS.findall(raw):
                assert name not in marks, f'mark {name} twice'
                if not re.match(r'(\{[a-z0-9-]+\})*$', raw[:raw.index('{' + name + '}')]):
                    marks[name] = between(place + 1)
                else:
                    marks[name] = between(place) if name in pauses else flat[place][1]
            place += 1
    return {name: round(at, 2) for name, at in marks.items()}


def hard_ranges(pages, words):
    """The passages between <sensible> marks, from their first word to the next one said."""
    ranges = []
    for page, timed in zip(pages, words):
        before, index, start = '', 0, 0
        for piece in re.split(r'(</?sensible>)', page):
            if piece == '<sensible>':
                start = index
            elif piece == '</sensible>':
                begin = timed[start][1]
                end = timed[index][1] if index < len(timed) else timed[-1][2]
                ranges.append([round(begin, 2), round(end, 2)])
            else:
                before += piece
                index = len(before.split())  # a mark may be stuck to a sign: « là<sensible>, »
        assert index == len(timed), page
    return ranges


SILENCE = -38  # dB: under it nothing is said


def voiced(starts, levels):
    """The same moments, but for those that fall in a silence before the voice is heard: they wait for it."""
    def end_of(first, is_silent):
        return next((one for one in range(first, len(levels)) if (levels[one] <= SILENCE) != is_silent), len(levels))

    def silence_from(first):
        """The next one long enough to be heard as such: a consonant can close the mouth for a moment."""
        begin = end_of(first, False)
        while begin < len(levels) and end_of(begin, True) - begin < 15:
            begin = end_of(end_of(begin, True), False)
        return begin

    moved = list(starts)
    index = 0
    while index < len(starts):
        at = round(starts[index] * 100)
        # The last breath of the word before can still sound there.
        near = silence_from(at) if at < len(levels) else at
        end = max(starts[index], (end_of(near if near - at < 6 else at, True) if at < len(levels) else at) / 100)
        # Several words can be there: they share the time up to the first one that is heard at its own.
        after = next((one for one in range(index + 1, len(starts)) if starts[one] >= end), len(starts))
        if 0.1 <= end - starts[index] and end < len(levels) / 100:
            until = min(starts[after] if after < len(starts) else end + 0.3 * (after - index), silence_from(round(end * 100)) / 100)
            for place in range(index, after):
                moved[place] = end + (until - end) * (place - index) / (after - index)
            index = after
        else:
            index += 1
    return moved


def word_steps(words, levels=()):
    """When each word begins, in twentieths of a second from the word before it: the application colours them."""
    last, pages = 0, []
    heard = iter(voiced([start for page in words for _, start, _ in page], levels))
    for page in words:
        starts = [round(next(heard) * 20) for _ in page]
        pages.append([start - before for before, start in zip([last, *starts], starts)])
        last = starts[-1]
    return pages


def moods_of(pages, names):
    """[place of a word, place of the direction it begins] of each page, flat: the storyteller's face follows them."""
    said = []
    for page in pages:
        changes = []
        for tag in TAGS.finditer(page):
            name = tag.group().strip(' []')
            if name not in names:
                names.append(name)
            changes += [len(spoken(page[:tag.start()]).split()), names.index(name)]
        said.append(changes)
    return said


TURN, REST, LETTER = 0.6, 0.7, 0.08  # seconds before a page, after it, and for each character of it


def guessed(page, hard):
    """A page nobody has asked for yet, about as long as it will be: the player lays the sounds of a story whole."""
    length, at, marks, starts = len(spoken(page)), 0, {}, []
    for raw in TAGS.sub('', page).split():
        starts.append(at)
        for name in MARKS.findall(raw):
            assert name not in marks, f'mark {name} twice'
            ahead = re.match(r'(\{[a-z0-9-]+\})*$', raw[:raw.index('{' + name + '}')])
            marks[name] = round(TURN + LETTER * (at if ahead else at + len(spoken(raw))), 2)
        at += len(spoken(raw)) + 1
    over = round(TURN + LETTER * length, 2)
    seconds = [round(TURN + LETTER * start, 2) for start in starts] + [over]
    found = {'seconds': round(over + REST, 2), 'marks': marks, 'said': [TURN, over]}
    return found | ({'hard': [[seconds[start], seconds[end]] for start, end in hard]} if hard else {})


def live_story(pages, app, pauses):
    """A story told page by page as it is listened to (ADR-0138): what its maker reads, what the player plans."""
    hard = []
    for page, shown in zip(pages, app):
        words = [[word, at, at + 1] for at, word in enumerate(spoken(page).split())]
        hard.append([[int(start), int(end)] for start, end in hard_ranges([shown], [words])])
    planned = [guessed(page, ranges) for page, ranges in zip(pages, hard)]
    marks = [name for page in planned for name in page['marks']]
    assert len(marks) == len(set(marks)), f'a mark twice in {marks}'
    script = {'pages': pages, 'waits': sorted(pauses & set(marks))}
    return script | ({'hard': hard} if any(hard) else {}), {'planned': planned}


def recordings(folder):
    return sorted(file for file in folder.glob('*') if file.suffix in ('.flac', '.mp3'))


def ffmpeg(*arguments, **options):
    return subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-y', *map(str, arguments)], capture_output=True, **options)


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


def levels_of(file):
    """The level of a voice, in dB, every hundredth of a second."""
    samples = wave(file)
    power = (samples[:len(samples) // 441 * 441].reshape(-1, 441) ** 2).mean(1)
    return [round(float(level)) for level in 10 * np.log10(power + 1e-9)]


def make_voice(audio, out):
    lufs, _ = loudness(audio)
    ffmpeg('-i', audio, '-af', f'volume={VOICE - lufs}dB,alimiter=limit=0.94:level=false', '-ac', '1', '-map_metadata', '-1', '-b:a', '128k', out, check=True)
    return {'levels': levels_of(out)}


# For a slow connection: a voice and a sound under it lose little there, and weigh under half.
LIGHT = ['-ac', '1', '-ar', '24000', '-map_metadata', '-1', '-b:a', '48k']


def make_light(file, out, voice=False):
    raised = ['-af', f'volume={VOICE - loudness(file)[0]}dB,alimiter=limit=0.94:level=false'] if voice else []
    ffmpeg('-i', file, *raised, *LIGHT, out, check=True)
    return {}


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
    recipe = [VOICE, UNDER_VOICE, HIGHEST, FILE_PEAK, *map(inspect.getsource, (ffmpeg, loudness, wave, levels_of, make_voice, make_sound))]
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

    def light(name, file, voice=False):
        return cached(f'low/{name}', [LIGHT, VOICE, file.read_bytes()], lambda made: make_light(file, made, voice))[0]

    def annotated(language, story, app):
        """The pages the voice reads: the very words of the app, with directions and marks."""
        pages = (source / 'texts' / language / f'{story}.txt').read_text().strip().split('\n\n')
        shown = [re.sub(r'\s+', ' ', HARD.sub('', page)) for page in app[story]]
        read = [re.sub(r'\s+', ' ', spoken(page)).strip() for page in pages]
        stuck = [page for page in pages if re.search(r'[^\s\]}]\[', page)]
        assert not stuck, (language, story, 'a direction inside a word', stuck)
        assert read == shown, (language, story, next((p for p in zip(read, shown) if p[0] != p[1]), 'pages'))
        return pages

    def waits_of(story):
        score = json.loads((source / 'scores' / f'{story}.json').read_text())
        return {noise['at'] for noise in score['noises'] if noise.get('wait')}

    voices, steps, moods, scripts, told = {}, {}, {}, {}, set()
    with tempfile.TemporaryDirectory() as folder, ThreadPoolExecutor(4) as pool:
        for language in sorted(path.name for path in (source / 'voices').iterdir()):
            app = app_pages(options.texts / language)

            def tell(audio):
                story = audio.stem
                pages = annotated(language, story, app)
                file, facts = cached(f'{language}/{story}', [recipe, audio.read_bytes()], lambda made: make_voice(audio, made))
                words = words_of(audio, pages)
                pauses = waits_of(story)
                marks = marks_of(pages, words, facts['levels'], pauses)
                for name in sorted(pauses & marks.keys()):
                    at = round(marks[name] * 100)
                    loud = max(facts['levels'][max(0, at - 2):at + 3], default=-90)
                    if loud > -32 and at < over(facts['levels']) * 100:
                        print(f'  {language}/{story}: the pause {name} at {marks[name]} s may cut a word ({loud} dB)')
                voice = {
                    'file': publish(f'l/{language}/{story}', file),
                    'light': publish(f'l/{language}/low/{story}', light(f'{language}/{story}', audio, voice=True)),
                    'seconds': round(over(facts['levels']) + 0.02, 2),
                    'marks': marks,
                    'pages': [[round(page[0][1], 2), round(page[-1][2], 2)] for page in words],
                }
                hard = hard_ranges(app[story], words)
                return story, voice | ({'hard': hard} if hard else {}), word_steps(words, facts['levels'])

            made = list(pool.map(tell, recordings(source / 'voices' / language)))
            voices[language] = {story: voice for story, voice, _ in made}
            steps[language] = {story: pages for story, _, pages in made}
            told |= voices[language].keys()

        # The languages whose voices are made on demand, for the stories that no file tells yet.
        live = source / 'live.json'
        for language, voice in (json.loads(live.read_text()) if live.exists() else {}).items():
            app, known, stories = app_pages(options.texts / language), voices.setdefault(language, {}), {}
            for story in sorted(file.stem for file in (source / 'texts' / language).glob('*.txt')):
                if story not in known:
                    stories[story], known[story] = live_story(annotated(language, story, app), app[story], waits_of(story))
            scripts[language] = voice | {'stories': stories}
            told |= stories.keys()

        for language, stories in voices.items():
            tones, app = [], app_pages(options.texts / language)
            said = {story: moods_of(annotated(language, story, app), tones) for story in sorted(stories)}
            moods[language] = {'names': tones, 'stories': said}

        scores = {story: json.loads((source / 'scores' / f'{story}.json').read_text()) for story in sorted(told)}
        used = set()
        for story, score in scores.items():
            layers, noises = score['music'] + score['places'], score['noises']
            used |= {one['sound'] for one in layers + noises if 'sound' in one}
            wanted = {mark for one in layers for mark in (one['from'], one['to'])} | {one['at'] for one in noises}
            for language, stories in voices.items():
                if story in stories:
                    parts = stories[story].get('planned', [stories[story]])
                    missing = {mark for mark in wanted if not FIXED_MARKS.fullmatch(mark)} - {mark for part in parts for mark in part['marks']}
                    assert not missing, (language, story, missing)

        def sound(name):
            raw = source / 'raw' / f'{name}.mp3'
            bounds, clip = names[name].get('bounds'), names[name].get('clip', 0)
            file, facts = cached(name, [recipe, raw.read_bytes(), bounds, clip], lambda made: make_sound(name, raw, made, bounds, clip, Path(folder)))
            return name, {'file': publish(f's/{name}', file), 'light': publish(f's/low/{name}', light(name, file))} | facts

        sounds = dict(pool.map(sound, sorted(used)))

    pointer = HEAD | {
        'scores': document('scores', {'sounds': sounds, 'scores': scores}),
        'voices': {language: document(f'voices/{language}', {'stories': stories}) | {'stories': len(stories)} for language, stories in voices.items()},
        'words': {language: document(f'words/{language}', {'stories': stories}) for language, stories in steps.items()},
        'moods': {language: document(f'moods/{language}', said) for language, said in moods.items()},
    } | ({'scripts': {language: document(f'scripts/{language}', script) for language, script in scripts.items()}} if scripts else {})
    (out / 'audio.json').write_text(json.dumps(pointer))
    weight = sum(file.stat().st_size for file in out.rglob('*') if file.is_file())
    print({language: len(stories) for language, stories in voices.items()}, len(sounds), 'sounds,', round(weight / 1e6, 1), 'MB')


if __name__ == '__main__':
    main()
