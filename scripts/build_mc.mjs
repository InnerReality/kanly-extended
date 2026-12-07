// Middle Chinese readings for every card: Baxter's transcription, the Qieyun position and the Guangyun fanqie.
// Data: npm tshet-uinh (the Qieyun/Guangyun tables) and tshet-uinh-examples (the Baxter deriver).
// Usage: node scripts/build_mc.mjs  (after build_hanzi.py) -> src/data/mc.json
import fs from 'node:fs'
import * as T from 'tshet-uinh'
import * as E from 'tshet-uinh-examples'

const bx = E.baxter()
const kanji = JSON.parse(fs.readFileSync('src/data/kanji.json', 'utf8'))
const hanzi = JSON.parse(fs.readFileSync('src/data/hanzi.json', 'utf8'))
const keys = Object.keys(kanji.kanji ?? kanji)
// The tables hold the Guangyun's own forms (羣 not 群, 閒 not 間): link forms through CEDICT's "variant of X" entries.
const cedict = JSON.parse(fs.readFileSync('data/raw/zh/cedict.json', 'utf8'))
const alt = new Map()
const link = (a, b) => { for (const [x, y] of [[a, b], [b, a]]) { if (!alt.has(x)) alt.set(x, new Set()); alt.get(x).add(y) } }
for (const e of cedict) {
  if ([...e.traditional].length !== 1) continue
  for (const g of e.english) for (const m of g.matchAll(/variant of ([^\[|,; ]+)/g)) {
    const t = [...m[1]][0]
    if (t && t !== e.traditional) link(e.traditional, t)
  }
}
// the Guangyun's own gloss, cut before its notes (又 another reading, 亦 also, 姓 surname, the fanqie, the count)
const gloss = g => g.replace(/(又|亦|出|姓|說文|釋名|廣雅|爾雅|案|俗|今|[^\s]{2}切).*$/u, '').slice(0, 16)
const out = {}
let none = 0
for (const k of keys) {
  // the traditional form first (氷 is in the tables as 冰), then the card's own form
  const forms = [...new Set([hanzi[k]?.t, k].filter(Boolean))]
  let rows = []
  for (const f of forms) { rows = T.資料.query字頭(f); if (rows.length) break }
  if (!rows.length) for (const f of forms) for (const v of alt.get(f) ?? []) { if (!rows.length) rows = T.資料.query字頭(v) }
  if (!rows.length) { none++; continue }
  const seen = new Map()
  for (const x of rows) {
    const b = bx(x.音韻地位)
    if (seen.has(b)) continue
    seen.set(b, { b, d: x.音韻地位.描述, f: x.反切 ? String(x.反切) + '切' : '', g: gloss(x.釋義 ?? '') })
  }
  out[k] = [...seen.values()].slice(0, 4)
}
fs.writeFileSync('src/data/mc.json', JSON.stringify(out))
console.log(keys.length, 'cards,', Object.keys(out).length, 'with Middle Chinese,', none, 'without')
