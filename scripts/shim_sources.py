"""Write data/raw/kanjidic2.xml.gz and data/raw/JMdict_e.gz in EDRDG's XML shape from mirrors that this
build machine can reach (edrdg.org is not reachable here): KANJIDIC2 from the kanjidic2-json npm package,
JMdict from the jamdict-data PyPI package (JMdict of 2020). Only the fields build_data.py reads are written.
Usage: shim_sources.py KANJIS.json jamdict.db RAWDIR"""
import gzip, json, sqlite3, sys
from xml.sax.saxutils import escape as E
kj, db, raw = sys.argv[1:4]
with gzip.open(f'{raw}/kanjidic2.xml.gz', 'wt', encoding='utf-8') as f:
    f.write('<?xml version="1.0" encoding="UTF-8"?>\n<kanjidic2>\n')
    for k in json.load(open(kj, encoding='utf-8')):
        rd = k.get('readings') or {}
        mean = k.get('meanings') or {}
        f.write(f'<character><literal>{E(k["literal"])}</literal><misc>')
        if k.get('grade'): f.write(f'<grade>{k["grade"]}</grade>')
        f.write(f'<stroke_count>{(k.get("strokeCounts") or [0])[0]}</stroke_count></misc><reading_meaning><rmgroup>')
        for t, key in (('ja_on', 'ja_on'), ('ja_kun', 'ja_kun'), ('pinyin', 'pinyin')):
            for r in rd.get(key, []) or []:
                f.write(f'<reading r_type="{t}">{E(r)}</reading>')
        en = mean.get('en', []) if isinstance(mean, dict) else mean
        for m in en or []:
            f.write(f'<meaning>{E(m)}</meaning>')
        f.write('</rmgroup></reading_meaning></character>\n')
    f.write('</kanjidic2>\n')
c = sqlite3.connect(db)
def grp(q):
    d = {}
    for a, b in c.execute(q): d.setdefault(a, []).append(b)
    return d
kanji = grp('select idseq, ID from Kanji order by ID'); ktext = dict(c.execute('select ID, text from Kanji'))
kjp = grp('select kid, text from KJP'); kana = grp('select idseq, ID from Kana order by ID')
kn = {i: (t, n) for i, t, n in c.execute('select ID, text, nokanji from Kana')}
knp = grp('select kid, text from KNP'); kni = grp('select kid, text from KNI')
sense = grp('select idseq, ID from Sense order by ID'); pos = grp('select sid, text from pos')
gloss = grp("select sid, text from SenseGloss where lang is null or lang='eng' or lang=''")
with gzip.open(f'{raw}/JMdict_e.gz', 'wt', encoding='utf-8') as f:
    f.write('<?xml version="1.0" encoding="UTF-8"?>\n<JMdict>\n')
    for (seq,) in c.execute('select idseq from Entry order by idseq'):
        f.write(f'<entry><ent_seq>{seq}</ent_seq>')
        for k in kanji.get(seq, []):
            f.write(f'<k_ele><keb>{E(ktext[k])}</keb>' + ''.join(f'<ke_pri>{E(p)}</ke_pri>' for p in kjp.get(k, [])) + '</k_ele>')
        for r in kana.get(seq, []):
            t, nk = kn[r]
            f.write(f'<r_ele><reb>{E(t)}</reb>' + ('<re_nokanji/>' if nk else '') + ''.join(f'<re_inf>{E(p)}</re_inf>' for p in kni.get(r, [])) + ''.join(f'<re_pri>{E(p)}</re_pri>' for p in knp.get(r, [])) + '</r_ele>')
        for s in sense.get(seq, []):
            f.write('<sense>' + ''.join(f'<pos>{E(p)}</pos>' for p in pos.get(s, [])) + ''.join(f'<gloss>{E(g)}</gloss>' for g in gloss.get(s, [])) + '</sense>')
        f.write('</entry>\n')
    f.write('</JMdict>\n')
print('ok')
