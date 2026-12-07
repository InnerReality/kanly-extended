// Tatoeba sentences for every card (the app shows them only in a language with no course line): up to two Chinese and two Japanese each,
// the easiest first (the rarest other character in the sentence as common as can be), short ones first.
// Sources (CC BY 2.0 FR, each sentence credited): npm tatoeba-sentence-pairs-in-mandarin-chinese-english (Chinese-English
// pairs) and @johnmorrisdotca/jisho (Japanese-English pairs as JMdict_e_examp links them, with furigana and authors).
// Usage: node scripts/build_sent.mjs <zh sentences.json> <jisho dist/data/examples dir>  (after build_hanzi.py) -> src/data/tatoeba.json
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { segment } from 'pinyin-pro'
import OpenCC from 'opencc-js'
import kuromoji from 'kuromoji'
import * as wanakana from 'wanakana'

const [zhFile, jaDir] = process.argv.slice(2)
const K = JSON.parse(fs.readFileSync('src/data/kanji.json', 'utf8')).kanji
const H = JSON.parse(fs.readFileSync('src/data/hanzi.json', 'utf8'))
const cedict = JSON.parse(fs.readFileSync('data/raw/zh/cedict.json', 'utf8'))
const toTw = OpenCC.Converter({ from: 'cn', to: 'tw' }), toCn = OpenCC.Converter({ from: 'tw', to: 'cn' })

// a character's card, and how common it is (0 for one with no card: the hardest)
const cardOf = new Map()
for (const [c, h] of Object.entries(H)) for (const x of [c, h.t, h.s]) if (x && !cardOf.has(x)) cardOf.set(x, c)
for (const c of Object.keys(K)) if (!cardOf.has(c)) cardOf.set(c, c)
const han = c => /\p{Script=Han}/u.test(c)
const freq = c => K[cardOf.get(c)]?.freq ?? 0
const ease = (s, me) => Math.min(1, ...[...s].filter(c => han(c) && !me.includes(c)).map(freq))

// simplified characters that stand for more than one traditional one (干: 乾 幹 干): a sentence written in simplified
// with one of them is left out, since its traditional form is a guess
const trads = new Map()
for (const e of cedict) if ([...e.simplified].length === 1)
  (trads.get(e.simplified) ?? trads.set(e.simplified, new Set()).get(e.simplified)).add(e.traditional)
const unsure = new Set([...trads].filter(([, t]) => t.size > 1).map(([s]) => s))

const PUNCT = { '，': ',', '。': '.', '？': '?', '！': '!', '、': ',', '：': ':', '；': ';', '“': '"', '”': '"', '「': '"', '」': '"' }
const cap = s => s.charAt(0).toUpperCase() + s.slice(1)
function pinyinOf(simp) {
  let out = ''
  for (const { origin, result } of segment(simp)) {
    if (PUNCT[origin] || /^\p{P}+$/u.test(origin)) out += PUNCT[origin] ?? origin
    else out += (out && !/["“]$/.test(out) ? ' ' : '') + result
  }
  return cap(out.trim())
}

// ---- Chinese
const zh = new Map()  // trad text -> line
for (const [, text, , en] of JSON.parse(fs.readFileSync(zhFile, 'utf8'))) {
  const n = [...text].length
  if (n < 4 || n > 22 || /[A-Za-z0-9０-９Ａ-Ｚａ-ｚ“”「」"]/.test(text) || zh.has(text)) continue
  const isTrad = toCn(text) !== text
  if (!isTrad && [...text].some(c => unsure.has(c))) continue
  const trad = isTrad ? text : toTw(text), simp = isTrad ? toCn(text) : text
  if (zh.has(trad)) { if (en.length < zh.get(trad).en.length) zh.get(trad).en = en; continue }
  zh.set(trad, { c: 'cn', text: simp, trad, en, orig: isTrad ? 't' : 's' })
}
console.log('Chinese sentences', zh.size)
const zhBy = new Map()
for (const l of zh.values()) for (const c of new Set(l.trad)) if (han(c)) (zhBy.get(c) ?? zhBy.set(c, []).get(c)).push(l)

// ---- Japanese
const ja = new Map()
for (const f of fs.readdirSync(jaDir).filter(f => /^s\d+\.data\.js$/.test(f))) {
  const { PIECE } = await import(pathToFileURL(path.join(jaDir, f)).href)
  for (const row of PIECE.rows) for (const ex of row.split('\t').slice(1)) {
    const [, marked, en, , num, jaBy, enBy] = ex.split('¦')
    const ruby = [], text = marked.replace(/｜([^《]+)《([^》]+)》/g, (_, b, r) => (ruby.push([b, r]), b))
    const n = [...text].length
    if (n < 5 || n > 26 || ja.has(text) || /[A-Za-zＡ-Ｚａ-ｚ]/.test(text)) continue
    ja.set(text, { c: 'jp', text, ruby, en, kana: marked.replace(/｜[^《]+《([^》]+)》/g, '$1'), cr: [parseInt(num, 36), jaBy, enBy] })
  }
}
console.log('Japanese sentences', ja.size)
const jaBy = new Map()
for (const l of ja.values()) for (const c of new Set(l.text)) if (han(c)) (jaBy.get(c) ?? jaBy.set(c, []).get(c)).push(l)

const tokenizer = await new Promise((ok, no) => kuromoji.builder({ dicPath: 'node_modules/kuromoji/dict' }).build((e, t) => e ? no(e) : ok(t)))
function romajiOf(l) {
  // words from kuromoji, joined as kana first (ナッ + タ is natta), each read as kuromoji reads it, or as the furigana says
  // where kuromoji has no reading
  const rubyOf = new Map(l.ruby)
  const words = []
  let glue = false
  for (const t of tokenizer.tokenize(l.text)) {
    const p = t.surface_form
    if (/^[\p{P}\s]+$/u.test(p)) { words.push(PUNCT[p] ?? (p === '。' ? '.' : p)); glue = false; continue }
    const kana = t.reading && t.reading !== '*' ? t.reading : rubyOf.get(p) ?? p
    // auxiliaries, suffixes, dependent verbs and the て of て-forms ride on the word before them
    const rides = t.pos === '助動詞' || t.pos === '動詞' && t.pos_detail_1 === '非自立' || t.pos_detail_1 === '接尾' ||
      t.pos === '助詞' && t.pos_detail_1 === '接続助詞' && /^[てで]$/.test(p)
    if (words.length && (rides || glue)) words[words.length - 1] += kana
    else words.push(kana)
    glue = t.pos === '助詞' && t.pos_detail_1 === '接続助詞' && /^[てで]$/.test(p)
  }
  let out = ''
  for (const w of words) {
    const r = /^[.,!?:;"]$/.test(w) ? w : wanakana.toRomaji(w)
    out += /^[.,!?:;"]$/.test(w) ? w : (out ? ' ' : '') + r
  }
  return cap(out.replace(/\bha\b/g, 'wa').replace(/\bhe\b/g, 'e').replace(/\bwo\b/g, 'o'))
}

// ---- choose
// a sentence about someone by name (Masako, Seattle) says little about the character: such come last
const named = en => /\s(?!I\b|I'|English|Chinese|Japanese|Japan|China|Mr|Mrs|Ms|Dr)[A-Z][a-z]/.test(en) ? 1 : 0
const pick = (list, me, taken) => list
  .filter(l => !taken.has(l))
  .map(l => ({ l, e: ease(l.trad ?? l.text, me), n: [...(l.trad ?? l.text)].length, name: named(l.en) }))
  .sort((a, b) => a.name - b.name || b.e - a.e || (a.l.orig === 't' ? 0 : 1) - (b.l.orig === 't' ? 0 : 1) || a.n - b.n)
  .slice(0, 2).map(x => x.l)

const out = { lines: {}, cards: {} }
const ids = new Map()
const idOf = l => { if (!ids.has(l)) { const id = (l.c === 'cn' ? 'tc' : 'tj') + ids.size; ids.set(l, id) } return ids.get(l) }
const useCount = new Map()
let nc = 0, nj = 0
for (const k of Object.keys(K)) {
  const h = H[k] ?? {}
  const as = []  // every card: the course lines are private and may be missing
  const me = [...new Set([k, h.t, h.s].filter(Boolean))]
  const got = []
  // a sentence already given to three cards is left for the others
  const busy = new Set([...useCount].filter(([, n]) => n >= 3).map(([l]) => l))
  if (!as.some(i => i.startsWith('cn'))) {
    const list = [...new Set(me.flatMap(c => zhBy.get(c) ?? []))]
    const p = pick(list, me, busy); got.push(...p); if (p.length) nc++
  }
  if (!as.some(i => i.startsWith('jp'))) {
    const list = jaBy.get(k) ?? []
    const p = pick(list, me, busy); got.push(...p); if (p.length) nj++
  }
  if (!got.length) continue
  for (const l of got) useCount.set(l, (useCount.get(l) ?? 0) + 1)
  out.cards[k] = got.map(idOf)
}
for (const [l, id] of ids) {
  if (l.c === 'cn') out.lines[id] = { c: 'cn', text: l.text, trad: l.trad, rd: pinyinOf(l.text), en: l.en }
  else out.lines[id] = { c: 'jp', text: l.text, ruby: l.ruby, rd: romajiOf(l), en: l.en, cr: l.cr }
}
// a Japanese sentence whose romaji still holds a kanji (kuromoji and the furigana both silent on it) is dropped
const bad = new Set(Object.entries(out.lines).filter(([, l]) => /\p{Script=Han}/u.test(l.rd)).map(([id]) => id))
for (const id of bad) delete out.lines[id]
for (const k of Object.keys(out.cards)) { out.cards[k] = out.cards[k].filter(id => !bad.has(id)); if (!out.cards[k].length) delete out.cards[k] }
console.log(bad.size, 'dropped for a kanji left in the romaji')
fs.writeFileSync('src/data/tatoeba.json', JSON.stringify(out))
console.log(Object.keys(out.cards).length, 'cards get sentences:', nc, 'Chinese,', nj, 'Japanese;', ids.size, 'sentences')
