"""Packs the course clips into one MP3 file per lesson (the clips end to end, unchanged) and writes
src/data/private/audiopack.json: each clip's path to [pack path, first byte, end byte]. A page hosted where files are counted
fetches a lesson's pack once and plays a clip as its own bytes, sliced out of it.

Usage: python3 scripts/pack_audio.py OUT_DIR   (packs go to OUT_DIR/audio/cn/089.mp3 and so on)"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
out = Path(sys.argv[1])
index, packs = {}, {}
for f in sorted((ROOT / 'public/audio').rglob('*.mp3')):
    course = f.parent.name
    lesson = re.match(r'\d+', f.stem).group(0)
    packs.setdefault(f'audio/{course}/{lesson}.mp3', []).append(f)
for pack, files in packs.items():
    dest = out / pack
    dest.parent.mkdir(parents=True, exist_ok=True)
    pos = 0
    with open(dest, 'wb') as w:
        for f in files:
            b = f.read_bytes()
            w.write(b)
            index[f'audio/{f.parent.name}/{f.name}'] = [pack, pos, pos + len(b)]
            pos += len(b)
json.dump(index, open(ROOT / 'src/data/private/audiopack.json', 'w'), separators=(',', ':'))
print(len(index), 'clips in', len(packs), 'packs')
