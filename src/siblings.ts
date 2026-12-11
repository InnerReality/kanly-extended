import { KANJI, lookalikes, soundFamily } from './data'

/** What makes two kanji worth telling apart, and what links them (via):
 * an `alike`, with the same parts but one (待 and 持 beside 寺, 未 and 末 beside one stroke) — for those, via names the
 * part the other has where this one has another (持 has 扌 where 待 has 彳); or a `sister`, sounding the same through
 * the part KanjiVG marks as phonetic (清, 情 and 晴 all セイ from 青) — for those, via is the sound they share.
 * The sound hint is a hint, not a rule: some members read otherwise, and those are the family's misses. */
export type Kind = 'alike' | 'sister'
export type Sib = { ch: string; kind: Kind; via: string }

const memo = new Map<string, Sib[]>()

/** The confusions of a kanji: its look-alikes first, then its sound sisters, each kind at most five, the most used
 * first (data.ts). Used as quiz distractors (Quiz.tsx) and as what the queue may ask instead of the best kanji
 * (levels.ts). Kept per kanji: the queue asks about the same ones again and again. */
export function confusions(ch: string, n = 5): Sib[] {
  const kept = memo.get(ch)
  if (kept) return kept
  const alike = lookalikes(ch).slice(0, n).map(l => ({ ch: l.ch, kind: 'alike' as Kind, via: l.theirs }))
  const f = soundFamily(ch)
  const sisters = f ? f.hits.filter(x => x !== ch && !!KANJI[x]).slice(0, n).map(x => ({ ch: x, kind: 'sister' as Kind, via: f.reading })) : []
  const all = [...alike, ...sisters]
  memo.set(ch, all)
  return all
}

/** Kanji that look alike though neither is the other with a part changed, so the part rule cannot find them: 万 is
 * 方 without the stroke on top, and the two are written alike but for it. Each is listed for the other, and shown
 * under look-alikes on both cards (Card.tsx, Lookalikes) beside the pairs the parts give. */
const LOOKALIKE: Record<string, string[]> = { 方: ['万'], 万: ['方'] }
export const looksLike = (ch: string): string[] => LOOKALIKE[ch] ?? []

/** Which of the options offered are confusions of the kanji asked: the pairs worth keeping in the log. */
export const confused = (els: string[], ch: string) => new Set(confusions(ch).filter(x => els.includes(x.ch)).map(x => x.ch))
