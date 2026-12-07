/** Typed pinyin against a word's: nǐ hǎo is right as ni3 hao3, nǐhǎo, ni3hao3 or ni hao. Tones may be left out, and the
 * reading still counts (tones: false says so); typed, every one must be right. The neutral tone may be typed as 5 or 0, or
 * left out. ü is ü, v or u: (lü, lv, lu:), never u (lu is another syllable). */
const MARKS: Record<string, number> = { '\u0304': 1, '\u0301': 2, '\u030c': 3, '\u0300': 4 }

/** Letters with ü as v, and the tone of each syllable in order (5: neutral). */
function parse(p: string): { letters: string; tones: number[] } {
  let letters = ''
  const tones: number[] = []
  const s = p.normalize('NFD').toLowerCase().replace(/u:/g, 'v').replace(/u\u0308/g, 'v')
  for (const ch of s) {
    if (/[a-z]/.test(ch)) letters += ch
    else if (MARKS[ch]) tones.push(MARKS[ch])  // one mark a syllable
    else if (/[0-5]/.test(ch)) tones.push(+ch === 0 ? 5 : +ch)
  }
  return { letters, tones }
}

/** The tone of each syllable of a word's pinyin as written with marks, neutral as 5. */
const tonesOf = (p: string) => p.split(/\s+/).filter(Boolean).map(syl => {
  const m = [...syl.normalize('NFD')].find(c => MARKS[c])
  return m ? MARKS[m] : 5
})

export function readsPinyin(typed: string, p: string): { ok: boolean; tones: boolean } {
  const a = parse(typed), want = parse(p)
  if (!a.letters || a.letters !== want.letters) return { ok: false, tones: false }
  if (!a.tones.length) return { ok: true, tones: false }
  const all = tonesOf(p), full = all.join(''), marked = all.filter(t => t !== 5).join('')
  const got = a.tones.join('')
  return { ok: got === full || got === marked, tones: true }
}
