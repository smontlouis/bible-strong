"""Turns the short annotations of the workshop into the texts read and the scores (ADR-0137). See README.md.

One line per page. `[tone]{mark}words` is placed before the words, `words{mark}` right after them, and
the phrases follow each other in the order of the text."""
import argparse, json, re
from pathlib import Path

from build import FIXED_MARKS, HARD, MARKS, app_pages

BEFORE = re.compile(r'(\[[^\]]+\])?((?:\{[^}]+\})*)(.*)')
INSIDE = re.compile(r'(.*?)((?:\{[^}]+\})+)(.*)')
LIKE = str.maketrans({'\u00a0': ' ', '\u202f': ' ', '’': "'", '‘': "'", '“': '"', '”': '"'})


def blocks(file):
    """{story: [line]} of a file whose blocks open with `# id`."""
    found = {}
    for block in re.split(r'(?m)^# ', file.read_text())[1:]:
        name, *lines = block.split('\n')
        found[name.strip()] = [line for line in lines if line.strip()]
    return found


def annotate(page, items):
    """The page with its directions and marks, without the app's own tags. Raises on words that are not there."""
    page = HARD.sub('', page)
    plain, at, placed = page.translate(LIKE), 0, []

    def find(words):
        found = plain.find(words.translate(LIKE), at)
        if found < 0:
            raise ValueError(f'not in the page: {words}')
        return found

    for item in items:
        tone, marks, rest = BEFORE.fullmatch(item).groups()
        inside = INSIDE.fullmatch(rest)
        words = inside[1] + inside[3] if inside else rest
        at = find(words)
        if tone or marks:
            placed.append((at, f'{tone} {marks}' if tone else marks))
        if inside:
            at += len(inside[1])
            placed.append((at, inside[2]))
    for index, piece in reversed(sorted(placed, key=lambda one: one[0])):
        page = page[:index] + piece + page[index:]
    return page


def score(lines):
    """`m:` music and `a:` places as `sound from to [dB]`, `n:` noises as `sound mark [wait] [dB]`."""
    made = {'lead': 2.5, 'tail': 5, 'music': [], 'places': [], 'noises': []}
    for line in lines:
        kind, entries = line.split(': ', 1)
        for entry in entries.split(';'):
            sound, first, *others = entry.split()
            if kind == 'n':
                wait, db = [float(one) for one in others] + [0] * (2 - len(others))
                noise = {'sound': sound, 'at': first, 'wait': wait, 'db': db}
                made['noises'].append({key: value for key, value in noise.items() if value not in (0, '-')})
            else:
                to, *db = others
                layer = {'sound': sound, 'from': first, 'to': to} | ({'db': float(db[0])} if db else {})
                made['music' if kind == 'm' else 'places'].append(layer)
    return made


def marks_wanted(made):
    layers = made['music'] + made['places']
    wanted = {one[key] for one in layers for key in ('from', 'to')} | {one['at'] for one in made['noises']}
    return {mark for mark in wanted if not FIXED_MARKS.fullmatch(mark)}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('language')
    parser.add_argument('--source', type=Path, required=True, help='the workshop: annotations, scores, texts')
    parser.add_argument('--texts', type=Path, required=True, help='the texts of the app, a folder per language')
    options = parser.parse_args()
    source, app, wrong = options.source, app_pages(options.texts / options.language), []
    for story, lines in blocks(source / 'annotations/partitions.txt').items():
        (source / 'scores' / f'{story}.json').write_text(json.dumps(score(lines), ensure_ascii=False, indent=1))
    folder = source / 'texts' / options.language
    folder.mkdir(parents=True, exist_ok=True)
    for story, lines in blocks(source / 'annotations' / f'{options.language}.txt').items():
        pages = []
        for number, (line, page) in enumerate(zip(lines, app[story], strict=True), 1):
            try:
                pages.append(annotate(page, line.split(' ', 1)[1].split('|')))
            except ValueError as error:
                wrong.append(f'{story}, page {number}: {error}')
        (folder / f'{story}.txt').write_text('\n\n'.join(pages) + '\n')
        placed = MARKS.findall('\n'.join(pages))
        twice = {mark for mark in placed if placed.count(mark) > 1}
        missing = marks_wanted(json.loads((source / 'scores' / f'{story}.json').read_text())) - set(placed)
        wrong += [f'{story}: twice {sorted(twice)}'] * bool(twice) + [f'{story}: missing {sorted(missing)}'] * bool(missing)
    raise SystemExit('\n'.join(wrong) or None)


if __name__ == '__main__':
    main()
