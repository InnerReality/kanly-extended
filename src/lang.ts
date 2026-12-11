/** Which script the app asks about: Japanese only, Chinese only, or both. Asked at the start (Learn.tsx, Start) and set
 * again in settings; kept in this browser (kanly/lang), like the romaji and the drawing speed (prefs.ts).
 *
 * It governs what is asked and what is shown: which reading a review asks (Review.tsx, `which`), which words are asked
 * through (words.ts, reviewWord and reviewWordZh), which characters enter the stream (levels.ts, fresh), which lines a
 * sentence question offers (Sentence.tsx, pickLine), and which rows a card shows and what it says aloud (Card.tsx).
 * A Japanese-only learner is not asked about a Mandarin reading, nor shown 音読み beside 読み; a Chinese-only one is
 * not asked about a Japanese reading, nor shown 読み beside pinyin.
 *
 * What it governs is what is asked and shown, not what is known. The two priors are fitted from every answer,
 * whichever script it came in (levels.ts, fitAll), and a probe is drawn only in the script asked (probe.ts): turning
 * Chinese off does not say the learner knows none of it. A Chinese native who has turned it off still stands at an
 * HSK level, and the Japanese practice is the second-hand evidence that moves the Chinese edge. */
import { hasJp } from './data'
import { HANZI } from './hanzi'

export type Lang = 'jp' | 'zh' | 'both'

const LANG = 'kanly/lang'
export const loadLang = (): Lang | null => { try { const v = localStorage.getItem(LANG); return v === 'jp' || v === 'zh' || v === 'both' ? v : null } catch { return null } }
export const saveLang = (l: Lang) => { try { localStorage.setItem(LANG, l) } catch {} }

/** The script asked now: both until it is set, which is what an app that came before this setting has. */
export const lang = (): Lang => loadLang() ?? 'both'

/** The three, in the order they are offered. */
export const LANGS: { l: Lang; label: string; said: string }[] = [
  { l: 'jp', label: 'Japanese only', said: 'Japanese readings, Japanese words, Japanese sentences' },
  { l: 'zh', label: 'Chinese only', said: 'Mandarin readings, Chinese words, Chinese sentences' },
  { l: 'both', label: 'both', said: 'both, as they are now' },
]

/** Whether a line of a course may be offered: a Chinese one ('cn') for Chinese, a Japanese one for Japanese, and both
 * for both (Sentence.tsx, pickLine). */
export const ofLine = (l: Lang, c: string) => l === 'both' || (l === 'zh' ? c === 'cn' : c !== 'cn')

/** Whether a character belongs to the script asked: a Japanese word reads it (jpReadings, data.ts) for Japanese,
 * Mandarin for Chinese, and either for both. */
export function inScript(ch: string, l: Lang = lang()): boolean {
  return l === 'both' || (l === 'zh' ? !!HANZI[ch]?.py.length : hasJp(ch))
}
