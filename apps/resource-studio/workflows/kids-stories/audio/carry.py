"""Carries the directions and marks of the French stories over to another language. See README.md.

`sheets` writes the pages side by side, a lot of stories to a file; each lot is answered with the other
language's pages, the same words with the same directions and marks; `check` keeps the good ones."""
import argparse, re
from pathlib import Path

from annotate import blocks
from build import HARD, MARKS, TAGS, app_pages, spoken

FROM = 'fr'
STUCK = re.compile(r'[^\s\]}]+\[[^]]*\]')  # « “[curious] Who »: the word is then found nowhere


def plain(text):
    return re.sub(r'\s+', ' ', text).strip()


def fault(french, shown, answered):
    """What is wrong in a story answered, or nothing."""
    if len(answered) != len(shown):
        return f'{len(answered)} pages, not {len(shown)}'
    for number, (source, page, answer) in enumerate(zip(french, shown, answered), 1):
        if plain(spoken(answer)) != plain(HARD.sub('', page)):
            return f'page {number}: the words changed'
        if stuck := STUCK.search(answer):
            return f'page {number}: a direction inside a word, {stuck[0]}'
        # In another order, a language only follows its own grammar.
        if sorted(MARKS.findall(answer)) != sorted(MARKS.findall(source)):
            return f'page {number}: marks {MARKS.findall(answer)}, not {MARKS.findall(source)}'
        if [tag.strip() for tag in TAGS.findall(answer)] != [tag.strip() for tag in TAGS.findall(source)]:
            return f'page {number}: directions {TAGS.findall(answer)}, not {TAGS.findall(source)}'
    return None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('step', choices=['sheets', 'check'])
    parser.add_argument('language')
    parser.add_argument('folder', type=Path, help='the lots: <n>.txt asked, <n>.<language>.txt answered')
    parser.add_argument('--source', type=Path, required=True)
    parser.add_argument('--texts', type=Path, required=True)
    parser.add_argument('--lot', type=int, default=20)
    options = parser.parse_args()
    known, folder = options.source / 'texts', options.folder
    app = app_pages(options.texts / options.language)
    # A whispered voice is lost under the sounds.
    french = {file.stem: file.read_text().replace('[whispers]', '[quietly]').strip().split('\n\n') for file in sorted((known / FROM).glob('*.txt'))}
    mine = known / options.language

    if options.step == 'sheets':
        folder.mkdir(parents=True, exist_ok=True)
        left = [story for story in french if story in app and not (mine / f'{story}.txt').exists()]
        for number, first in enumerate(range(0, len(left), options.lot), 1):
            sheet = ''
            for story in left[first:first + options.lot]:
                pages = [HARD.sub('', page) for page in app[story]]
                assert len(pages) == len(french[story]), story
                sheet += f'# {story}\n' + ''.join(f'{FROM} {one}\n{options.language} {two}\n' for one, two in zip(french[story], pages)) + '\n'
            (folder / f'{number:02}.txt').write_text(sheet)
        print(len(left), 'stories to do')
        return

    mine.mkdir(parents=True, exist_ok=True)
    kept, wrong = 0, []
    for file in sorted(folder.glob(f'*.{options.language}.txt')):
        for story, lines in blocks(file).items():
            answered = [line.removeprefix(f'{options.language} ') for line in lines]
            why = fault(french[story], app[story], answered)
            if why:
                wrong.append(f'{file.name} {story}: {why}')
            else:
                (mine / f'{story}.txt').write_text('\n\n'.join(answered) + '\n')
                kept += 1
    print(kept, 'kept,', len(wrong), 'to do again', *wrong, sep='\n')


if __name__ == '__main__':
    main()
