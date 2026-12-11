# /// script
# dependencies = ["wordfreq==3.1.1"]
# ///
"""The frequency of every character Kanly teaches, in Chinese.

How often each character is written, as a share of all characters written: every word wordfreq knows (subtitles, web,
news, books, Wikipedia), weighted by how often it is used, a character counted wherever it occurs, alone or inside a
word — the same measure as the Japanese `freq` of `kanji.json` (build_data.py, char_frequency), on the Chinese side.

The measure is of simplified text, so a character is looked up under its simplified form: the Japanese 駅 is counted as
its 驿, 顔 as 颜, 麺 as 面. Those forms are the ones `hanzi.json` gives each card.

Writes src/data/zhfreq.json — {character: share of all characters written}, keyed by the character as a card knows it.
Usage: uv run scripts/build_zhfreq.py
"""
import json
import re
from collections import Counter
from pathlib import Path

from wordfreq import get_frequency_dict

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'src/data'
HANZI = json.load(open(OUT / 'hanzi.json', encoding='utf-8'))
KANJI = json.load(open(OUT / 'kanji.json', encoding='utf-8'))['kanji']

cf = Counter()
for w, f in get_frequency_dict('zh').items():
    for c in w:
        if re.match(r'[㐀-鿿]', c):
            cf[c] += f
total = sum(cf.values())

# a card's character under the form the corpus writes: its simplified form from hanzi.json, the character itself
# where the dictionary has none of it (a Japanese-only kanji, 麽)
zh = {}
for ch in KANJI:
    form = (HANZI.get(ch) or {}).get('s') or ch
    zh[ch] = round(cf.get(form, 0) / total, 9)

json.dump(zh, open(OUT / 'zhfreq.json', 'w', encoding='utf-8'), ensure_ascii=False, sort_keys=True)
missing = [c for c, v in zh.items() if v == 0]
print(f'{len(zh)} characters, {len(missing)} without a Chinese frequency, '
      f'top: {", ".join(f"{c} {zh[c]:.4f}" for c in sorted(zh, key=lambda c: -zh[c])[:8])}')
