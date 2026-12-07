// Small cleanups after build_hanzi.py (run before build_mc.mjs and build_sent.mjs):
// - a word whose CEDICT gloss is only "variant of 計劃|计划[ji4 hua4]" gets the gloss of the word it is a variant of;
// - a character's meanings say each sense once (這: "this" and "this; the" become "this" and "the").
import fs from 'node:fs'

const kj = JSON.parse(fs.readFileSync('src/data/kanji.json', 'utf8'))
const H = JSON.parse(fs.readFileSync('src/data/hanzi.json', 'utf8'))
const cedict = JSON.parse(fs.readFileSync('data/raw/zh/cedict.json', 'utf8'))
const byTrad = new Map()
for (const e of cedict) if (!byTrad.has(e.traditional)) byTrad.set(e.traditional, e)

const VAR = /^(?:\(\w+\)\s*)?(?:Taiwan |Japanese |old |archaic |erroneous )?variant of ([^\[|;]+)(?:\|[^\[;]+)?(?:\[[^\]]*\])?/
// the pinyin and simplified form CEDICT writes after a Chinese word (計劃|计划[ji4 hua4]) go; "Taiwan pr. [da4]" stays
const clean = g => g.replace(/([\p{Script=Han}…])\|[^\s;,)\[]+/gu, '$1').replace(/([\p{Script=Han}…])\[[^\]]*\]/gu, '$1').replace(/\s+/g, ' ').trim()
let words = 0
for (const h of Object.values(H)) for (const w of h.zw ?? []) {
  const senses = w.g.split('; ')
  const out = []
  for (const s of senses) {
    const m = s.match(VAR)
    if (!m) { out.push(s); continue }
    const target = byTrad.get(m[1].trim())
    const tg = target?.english.filter(x => !VAR.test(x)).slice(0, 2).join('; ')
    if (tg) out.push(clean(tg))
  }
  const g = [...new Set(out.map(clean))].join('; ')
  if (g && g !== w.g) { w.g = g; words++ }
}

let chars = 0
for (const k of Object.values(kj.kanji)) {
  if (!k.means?.length) continue
  const seen = new Set(), means = []
  for (const [text, on] of k.means) {
    const parts = text.split(/;\s*/).filter(p => p && !seen.has(p.toLowerCase()))
    parts.forEach(p => seen.add(p.toLowerCase()))
    if (parts.length) means.push([parts.join('; '), on])
  }
  if (means.length !== k.means.length || means.some((m, i) => m[0] !== k.means[i][0])) { k.means = means; chars++ }
}
fs.writeFileSync('src/data/hanzi.json', JSON.stringify(H))
fs.writeFileSync('src/data/kanji.json', JSON.stringify(kj))
console.log(words, 'word glosses resolved,', chars, 'characters with meanings said once')
