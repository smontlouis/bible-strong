"""Writes the batch that make.mjs sends to ElevenLabs: the voices and sounds the workshop does not have yet."""
import argparse, json
from pathlib import Path

from build import MARKS, recordings


def missing_voices(source, language, voice):
    done = {file.stem for kind in ('takes', 'voices') for file in recordings(source / kind / language)}
    return [
        {'file': f'{language}-{file.stem}', 'voice': voice, 'language': language, 'text': MARKS.sub('', file.read_text()).strip()}
        for file in sorted((source / 'texts' / language).glob('*.txt'))
        if file.stem not in done
    ]


def missing_sounds(source):
    known = json.loads((source / 'sounds.json').read_text())
    rows = [line.split('|') for line in (source / 'annotations/sons-nouveaux.txt').read_text().splitlines() if line]
    return [
        {'id': name, 'seconds': int(seconds), 'prompt': prompt, 'loop': name.startswith('a-')}
        for name, seconds, _, prompt in rows
        if name not in known
    ]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('language')
    parser.add_argument('voice', help='the ElevenLabs id of the voice')
    parser.add_argument('--source', type=Path, required=True, help='the workshop')
    options = parser.parse_args()
    batch = {'voices': missing_voices(options.source, options.language, options.voice), 'sounds': missing_sounds(options.source)}
    print(json.dumps(batch, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
