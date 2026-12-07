# /// script
# requires-python = ">=3.12"
# dependencies = ["wordfreq==3.1.1", "numpy==2.3.4", "fonttools==4.69.1", "brotli==1.2.1", "opencc-python-reimplemented==0.1.7"]
# ///
"""The characters beyond jōyō: every character of HSK 3.0 (levels 1 to 7-9) and TBCL (levels 1 to 7) that no jōyō
kanji stands for, added to src/data/kanji.json after Kanly's build (scripts/build_data.py) and before
scripts/build_hanzi.py, which then gives them their Chinese layer like any other card.

Each one is keyed by its Japanese form where Japan has its own (KANJIDIC2 and OpenCC's JPVariants), else by its
traditional form. Its parts come from KanjiVG where it has the character, else from the IDS description; its meaning
from CC-CEDICT (KANJIDIC2 when CEDICT has none), its on and kun from KANJIDIC2. There is no written card: no story,
no chosen Japanese words; Chinese words come from CEDICT in build_hanzi.py. `zh: true` marks them: the app asks
their meaning and Mandarin reading, never the Japanese one.

Difficulty: after every jōyō kanji, by level (the lower of the HSK and TBCL ones), then by how often Chinese text
uses them (wordfreq zh). The share of text used to weigh them is half the Chinese one (see freq below).

Run: uv run scripts/build_extra.py   (after build_data.py)"""
import json, re, sys
from collections import Counter
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_data as B
from opencc import OpenCC
from wordfreq import get_frequency_dict

ROOT, RAW = B.ROOT, B.RAW
APP = ROOT / "src" / "data"
s2tw, t2s, t2tw = OpenCC("s2tw"), OpenCC("t2s"), OpenCC("t2tw")


def japanese_words(forms: dict[str, set[str]], most: int = 8) -> dict[str, list[dict]]:
    import gzip
    import xml.etree.ElementTree as ET
    jf = get_frequency_dict("ja")  # looked up whole: word_frequency would need MeCab to split Japanese
    by_char = {f: c for c, fs in forms.items() for f in fs}
    found: dict[str, list[tuple]] = {}
    for _, e in ET.iterparse(gzip.open(RAW / "JMdict_e.gz"), events=("end",)):
        if e.tag != "entry":
            continue
        rebs = [r for r in e.findall("r_ele") if r.find("re_nokanji") is None]
        for k in e.findall("k_ele"):
            w = k.findtext("keb")
            hit = {by_char[x] for x in w if x in by_char}
            if not hit or not rebs or any(ch.isdigit() for ch in w):
                continue
            pri = {p.text for p in k.findall("ke_pri")}
            r = rebs[0].findtext("reb")
            g = "; ".join(x.text for x in e.find("sense").findall("gloss")[:2])
            f = jf.get(w, 0)
            for c in hit:
                found.setdefault(c, []).append((not pri, -f, w, r, g, f))
            break  # the entry's first spelling with the character
        e.clear()
    out = {}
    for c, ws in found.items():
        seen, keep = set(), []
        for _, _, w, r, g, f in sorted(ws):
            if w in seen or len(w) > 6:
                continue
            seen.add(w)
            keep.append({"w": w, "r": r, "g": g, "reading": "", "furigana": [[w, r]], "f": round(f * 1e6, 1)})
            if len(keep) >= most:
                break
        out[c] = keep
    return out


def main() -> None:
    D = json.loads((APP / "kanji.json").read_text())
    K, C, order = D["kanji"], D["components"], D["order"]
    jp2t, t2jp = {}, {}
    for l in [*open(RAW / "zh/JPVariants-extra.txt", encoding="utf-8")][1:] + [*open(RAW / "zh/JPVariants.txt", encoding="utf-8")]:
        t, j = l.rstrip("\n").split("\t")
        for x in j.split(" "):
            jp2t.setdefault(x, t)
            t2jp.setdefault(t, x)
    trad = lambda c: t2tw.convert(jp2t.get(c, c))
    have = {trad(c) for c in K} | set(K)

    # the lists, by traditional form; a character's level is the lower of the two
    lv: dict[str, dict] = {}
    for l in open(RAW / "zh/hsk30.tsv", encoding="utf-8"):
        s, n = l.rstrip("\n").split("\t")[:2]
        if n.isdigit():
            lv.setdefault(t2tw.convert(s2tw.convert(s)), {}).setdefault("hsk", int(n))
    for l in open(RAW / "zh/tbcl.tsv", encoding="utf-8"):
        t, n = l.rstrip("\n").split("\t")[:2]
        if (m := re.search(r"\d", n)):
            lv.setdefault(t2tw.convert(t), {}).setdefault("tbcl", int(m.group()))
    kd = B.load_kanjidic()
    extra = {}
    for t, v in lv.items():
        if t in have or len(t) != 1:
            continue
        key = t2jp.get(t, t)
        if key in have or key in K:
            continue
        extra[key] = {"t": t, **v}

    zf = get_frequency_dict("zh")
    zfreq = Counter()
    for w, f in zf.items():
        for c in w:
            zfreq[c] += f
    tot = sum(zfreq.values())
    # wordfreq's Chinese is simplified, so 傢 would count all of 家 and 齣 all of 出: a traditional form that is not the
    # usual one of its simplified form gets a twentieth. Half of Chinese use, as a character used only in Chinese
    # serves half of what is read in both languages (a jōyō kanji keeps its Japanese share, as in Kanly).
    usual = lambda t: s2tw.convert(t2s.convert(t)) == t
    freq = lambda t: zfreq[t2s.convert(t)] / tot / 2 * (1 if usual(t) else 0.05)
    rank = sorted(extra, key=lambda c: (min(extra[c].get("hsk", 9), extra[c].get("tbcl", 9)), -freq(extra[c]["t"])))
    top = len(K)

    # meanings: CEDICT's senses of the traditional character, without names, variants and classifiers
    # (a grammatical particle's entry first: 嗎 is the question particle before it is "(coll.) what?" or morphine)
    ced: dict[str, list[str]] = {}
    wanted = {x["t"] for x in extra.values()}
    entries = [e for e in json.load(open(RAW / "zh/cedict.json", encoding="utf-8"))
               if len(e["traditional"]) == 1 and e["traditional"] in wanted and not e["pinyin"][:1].isupper()]
    entries.sort(key=lambda e: not any("particle" in g for g in e["english"]))
    for e in entries:
        t = e["traditional"]
        for g in e["english"]:
            g = re.sub(r"\s*\((?:Tw|old|archaic|dialect|literary)[^)]*\)", "", g).strip()
            if g.startswith("(") and g.endswith(")") and g.count("(") == 1:  # (question particle for "yes-no" questions)
                g = g[1:-1]
            if not g or re.match(r"(CL:|variant of|old variant|surname|used in|see |abbr\. for|erhua variant|Japanese variant|Note:|phonetic\b|loanword\b|transliteration)", g):
                continue
            ced.setdefault(t, [])
            if g not in ced[t]:
                ced[t].append(g)

    # parts: KanjiVG, else the IDS description one level down
    trees = B.load_trees(set(extra), kd | {c: {"strokes": 1, "meanings": []} for c in extra if c not in kd})
    ids = B.load_ids()
    known = lambda el: el in K or el in C or el in trees

    def strokes_of(el: str) -> int:
        if el in kd:
            return kd[el]["strokes"]
        if el in K:
            return K[el]["strokes"]
        if el in trees:
            return trees[el]["strokes"]
        return 1

    def ids_tree(ch: str, depth: int = 0) -> dict:
        op, parts = ids.get(ch, ("", []))
        kids = []
        for p in parts:
            if len(p) == 1 and p != ch and not p.startswith("&"):
                kids.append(K[p]["tree"] if p in K else ids_tree(p, depth + 1) if depth < 2 and p in ids and p not in C else
                            {"el": p, "strokes": strokes_of(p), "kids": []})
            elif len(p) > 1 and p[0] in B.ROLES:  # a nested description: its single characters
                kids += [{"el": q, "strokes": strokes_of(q), "kids": []} for q in p if q not in B.ROLES and not q.startswith("&") and len(q) == 1]
        return {"el": ch, "strokes": strokes_of(ch), "kids": kids}

    inner = {}
    for c in K:
        for n in B.subtrees(K[c]["tree"]):
            if n["el"] in extra and n["kids"] and n["el"] not in inner:
                inner[n["el"]] = {**n, "strokes": strokes_of(n["el"])}
    comp_names = B.load_components()
    out_k, missing = {}, []
    for i, ch in enumerate(rank):
        x = extra[ch]
        # one already inside a jōyō kanji (愈 in 癒) keeps the parts it has there, so the order stays parts first
        tree = inner.get(ch) or trees.get(ch) or ids_tree(ch)
        if not tree["kids"] and ch not in trees and ch not in ids:
            missing.append(ch)
        senses = ced.get(x["t"]) or (kd.get(ch) or {}).get("meanings") or []
        senses = [s for s in senses if len(s) < 60][:6] or senses[:1] or ["?"]
        kw = re.split(r"[;,]", re.sub(r"\([^)]*\)", "", senses[0]))[0].strip() or senses[0]
        if len(kw) > 20:  # a keyword fits beside the faces: "plural marker for pronouns" is "plural marker"
            kw = re.split(r" (?:for|of|indicating|used|expressing|to indicate|that|in|similar|equivalent|placed|between|by|mentioned) ", kw)[0]
        if len(kw) > 22:  # else a shorter sense, KANJIDIC's meaning, or the words that fit
            short = [re.split(r"[;,]", re.sub(r"\([^)]*\)", "", x))[0].strip() for x in senses[1:3] + (kd.get(ch) or {}).get("meanings", [])[:1]]
            short = [x for x in short if 0 < len(x) <= 22]
            kw = short[0] if short else " ".join(kw[:23].split(" ")[:-1])
        k = kd.get(ch) or {"grade": None, "strokes": tree["strokes"], "on": [], "kun": [], "meanings": []}
        out_k[ch] = {
            **k, "strokes": k["strokes"] or tree["strokes"],
            "freq": freq(x["t"]), "sum": [n["el"] for n in tree["kids"]], "tree": tree,
            "keyword": kw, "also": senses[1:4], "means": [[m, True] for m in dict.fromkeys([kw] + [re.sub(r"\s*\([^)]*\)\s*", " ", m).strip() for m in senses[1:3]]) if m and len(m) <= 28],
            "readings": [{"r": r, "share": 0} for r in (k["on"] + k["kun"])[:3]], "alone": None, "words": [], "nshown": 0, "written": False,
            "level": top + i, "flevel": top + i, "kanken": 0, "use": 0, "zh": True,
            **({"hsk": x["hsk"]} if "hsk" in x else {}), **({"tbcl": x["tbcl"]} if "tbcl" in x else {}),
        }

    # Japanese words: JMdict entries written with the character (its Japanese form or its traditional one), the common
    # ones first, then by how often Japanese text uses them; read whole (no furigana per character, no written card)
    jw = japanese_words({c: {c, extra[c]["t"]} for c in out_k})
    for c, ws in jw.items():
        out_k[c]["words"], out_k[c]["nshown"] = ws, min(len(ws), 5)
    # each part's place in its whole (left, top, ⿺ …), as in Kanly's trees, and only the fields those keep
    B.place({c: k["tree"] for c, k in out_k.items()})
    def strip(t: dict) -> dict:
        return {"el": t["el"], "strokes": t["strokes"], **{a: t[a] for a in ("phon", "radical", "pos") if a in t}, "kids": [strip(k) for k in t["kids"]]}
    for k in out_k.values():
        k["tree"] = strip(k["tree"])
    # every new character is a component of its own too (the graph and the parts list go by components)
    for ch, k in out_k.items():
        C.setdefault(ch, {"meaning": k["keyword"], **({"on": kd[ch]["on"], "kun": kd[ch]["kun"]} if ch in kd else {}), "joyo": False, "usedIn": []})
    # parts not seen before become components; every part learns which new characters use it
    def walk(t: dict):
        yield t
        for k in t["kids"]:
            yield from walk(k)
    for ch, k in out_k.items():
        for n in walk(k["tree"]):
            el = n["el"]
            if el == ch:
                continue
            if el not in C:
                m = (K[el]["keyword"] if el in K else out_k[el]["keyword"] if el in out_k else
                     comp_names[el]["meaning"] if el in comp_names else ((kd.get(el) or {}).get("meanings") or [None])[0])
                C[el] = {**({"meaning": m} if m else {}), **({"on": kd[el]["on"], "kun": kd[el]["kun"]} if el in kd else {}),
                         "joyo": el in K, "usedIn": []}
            if ch not in C[el]["usedIn"]:
                C[el]["usedIn"].append(ch)
    # the learning order: after jōyō, each new character after its parts
    seen = set(order)
    own = {c: k["tree"] for c, k in out_k.items()}
    for ch in rank:
        for n in B.prerequisites(ch, own):  # a part that is itself a new character brings its own parts first
            if n not in seen:
                seen.add(n)
                order.append(n)
    K.update(out_k)
    (APP / "kanji.json").write_text(json.dumps(D, ensure_ascii=False, separators=(",", ":")))

    strokes = json.loads((APP / "strokes.json").read_text())
    new = B.load_strokes({n for n in order if n not in strokes})
    strokes.update(new)
    (APP / "strokes.json").write_text(json.dumps(strokes, ensure_ascii=False, separators=(",", ":")))
    B.build_faces(order, APP)
    by = Counter(min(x.get("hsk", 9), x.get("tbcl", 9)) for x in extra.values())
    print(f"{len(out_k)} characters beyond jōyō (by lower level: {dict(sorted(by.items()))}); "
          f"{sum(1 for c in out_k if c in trees)} with KanjiVG parts, {sum(1 for c in out_k if c in new)} drawn; "
          f"{len(missing)} without parts: {''.join(missing)}; order now {len(order)} items")


if __name__ == "__main__":
    main()
