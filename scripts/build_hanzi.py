# /// script
# dependencies = ["wordfreq==3.1.1", "opencc-python-reimplemented==0.1.7"]
# ///
"""The Chinese layer of every card, and the Assimil lines.
Reads src/data/kanji.json (Kanly's build), data/raw/zh/cedict.json (CC-CEDICT, from the cedict-json npm package),
data/raw/zh/JPVariants.txt (OpenCC: traditional <-> shinjitai), KANJIDIC2 pinyin, and the Assimil lesson files.
Writes src/data/hanzi.json (public sources only) and src/data/private/assimil.json (the private course text).
Usage: uv run scripts/build_hanzi.py [ASSIMIL_OUT]   (the folder with cn/ jp/ audio/; left out, no course lines)"""
import gzip, json, re, sys, glob, os, xml.etree.ElementTree as ET
from pathlib import Path
from opencc import OpenCC
from wordfreq import word_frequency, get_frequency_dict
ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / 'data' / 'raw'
A = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('/no-assimil')  # without the course files: no lines
s2tw, t2s, t2tw = OpenCC('s2tw'), OpenCC('t2s'), OpenCC('t2tw')
K = json.load(open(ROOT / 'src/data/kanji.json', encoding='utf-8'))['kanji']
jp2t = {}
for l in [*open(RAW / 'zh/JPVariants-extra.txt', encoding='utf-8')][1:] + [*open(RAW / 'zh/JPVariants.txt', encoding='utf-8')]:
    t, j = l.rstrip('\n').split('\t')
    for x in j.split(' '): jp2t.setdefault(x, t)
def trad(c): return t2tw.convert(jp2t.get(c, c))
def simp(c): return t2s.convert(trad(c))
# pinyin with tone marks
MARK = {'a': 'āáǎà', 'e': 'ēéěè', 'i': 'īíǐì', 'o': 'ōóǒò', 'u': 'ūúǔù', 'ü': 'ǖǘǚǜ'}
def mark(syl):
    syl = syl.replace('u:', 'ü').replace('v', 'ü')
    m = re.match(r'^([a-zü]+)([1-5])$', syl, re.I)
    if not m: return syl
    s, t = m.group(1), int(m.group(2))
    if t == 5: return s
    low = s.lower()
    i = low.find('a') if 'a' in low else low.find('e') if 'e' in low else low.find('ou') if 'ou' in low else max(low.rfind(v) for v in 'iouü')
    if i < 0: return s  # m, ng, hm: no vowel to mark
    ch = low[i]
    return s[:i] + MARK[ch][t - 1] + s[i + 1:]
def pin(p): return ' '.join(mark(x) for x in p.split())
# KANJIDIC pinyin
kdpin = {}
for ch in ET.parse(gzip.open(RAW / 'kanjidic2.xml.gz')).getroot().iter('character'):
    kdpin[ch.findtext('literal')] = [r.text for r in ch.iter('reading') if r.get('r_type') == 'pinyin']
# CEDICT: single-character readings and words
ZF = get_frequency_dict('zh')
ced = json.load(open(RAW / 'zh/cedict.json', encoding='utf-8'))
charread, words, every = {}, {}, {}
for e in ced:
    t, s, p, en = e['traditional'], e['simplified'], e['pinyin'], e['english']
    if not re.fullmatch(r'[㐀-鿿]+', t): continue
    if p[:1].isupper(): continue  # names
    if len(t) > 1: every.setdefault(t, (s, p, en))
    if len(t) == 1:
        charread.setdefault(t, [])
        if p.lower() not in [x for x, _ in charread[t]]: charread[t].append((p.lower(), en))
    else:
        f = ZF.get(s, 0)
        if f <= 0: continue
        for c in set(t): words.setdefault(c, []).append((f, t, s, p, en))
# HSK 3.0: the level (1 to 6, 7 for the advanced band 7-9) of each character, by its simplified form
hsk = {}
for l in open(RAW / 'zh/hsk30.tsv', encoding='utf-8'):
    ch, lv = l.rstrip('\n').split('\t')[:2]
    if lv.isdigit(): hsk.setdefault(ch, int(lv))
# Japanese words in Kanly, as traditional strings, to tag shared words
jpw = {}
for c, k in K.items():
    for w in k['words']:
        jpw.setdefault(''.join(trad(x) for x in w['w']), w)
# Assimil
lines, refs = {}, {}
cjk = re.compile(r'[㐀-鿿]')
for course in ('cn', 'jp'):
    for p in sorted(glob.glob(str(A / course / '*.json'))):
        d = json.load(open(p, encoding='utf-8'))
        L = d['lesson']
        items = [('', x) for x in d['lines']] + [('e', x) for x in d.get('exercise', [])]
        for i, (kind, x) in enumerate(items):
            clip = (x.get('audio') or {}).get('clip')
            n = x.get('n', 0)
            lid = f'{course}{L}-{kind}{n if not kind else items.index((kind, x)) - len(d["lines"]) + 1}'
            rec = {'c': course, 'L': L, 'k': kind, 'text': x['text'], 'en': x.get('en', ''), 'rd': x.get('reading', '')}
            if course == 'cn': rec['trad'] = x.get('trad', s2tw.convert(x['text']))
            if x.get('ruby'): rec['ruby'] = x['ruby']
            if clip: rec['a'] = clip
            if x.get('notes'):
                rec['notes'] = [nn['text'] for nn in d.get('notes', []) if nn.get('n') in x['notes']]
            lines[lid] = rec
            chars = set(cjk.findall(rec.get('trad', '') + x['text']))
            for c in chars:
                key = c
                refs.setdefault(key, []).append(lid)
# per kanji
out = {}
for c, k in K.items():
    t, s = trad(c), simp(c)
    rd = charread.get(t, [])
    if k.get('zh'):  # beyond jōyō: a particle's reading first (嗎 ma before má), as its meaning is (build_extra.py)
        rd = sorted(rd, key=lambda x: not any('particle' in g for g in x[1]))
    py = [pin(p) for p, _ in rd] or [pin(p) for p in kdpin.get(c, [])]
    ws = sorted(words.get(t, []), reverse=True)[:12]
    zw = []
    for f, wt, wsimp, p, en in ws:
        j = jpw.get(wt)
        zw.append({'t': wt, 's': wsimp, 'p': pin(p), 'g': '; '.join([x for x in en if not x.startswith('CL:')][:2]), 'f': round(f * 1e6, 1), **({'jp': j['w'], 'jr': j['r'], 'jg': j['g']} if j else {})})
    # Assimil lines: Chinese lines through the traditional or simplified form, Japanese ones through the kanji itself
    ids = []
    for key in {t, s}:
        ids += [i for i in refs.get(key, []) if i.startswith('cn')]
    ids += [i for i in refs.get(c, []) if i.startswith('jp')]
    seen = []
    for i in ids:
        if i not in seen: seen.append(i)
    # each Japanese word of the kanji that Chinese writes the same way (in traditional), beyond the words above
    jz, top = {}, {z['t'] for z in zw}
    for w in k['words']:
        wt = ''.join(trad(x) for x in w['w'])
        if wt in top or wt not in every: continue
        ws_, p, en = every[wt]
        jz[w['w']] = {'t': wt, 's': ws_, 'p': pin(p), 'g': '; '.join([x for x in en if not x.startswith('CL:')][:2])}
    out[c] = {'t': t, 's': s, 'py': py[:4], 'zw': zw, 'as': seen, **({'hsk': hsk[s]} if s in hsk else {}), **({'jz': jz} if jz else {})}
json.dump(out, open(ROOT / 'src/data/hanzi.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
(ROOT / 'src/data/private').mkdir(exist_ok=True)
json.dump(lines, open(ROOT / 'src/data/private/assimil.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
have = sum(1 for v in out.values() if v['as'])
print(f'{sum(len(v.get("jz", {})) for v in out.values())} more Japanese words paired with Chinese ones')
print(f'{len(out)} kanji, {have} with Assimil lines, {len(lines)} lines; {sum(1 for v in out.values() if v["zw"])} with Chinese words')
