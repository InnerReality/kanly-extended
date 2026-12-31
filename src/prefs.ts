/** How the app is shown, as set in settings; kept in this browser. */
import { kanaKnown } from './Kana'

/** How fast a kanji is drawn: how many times as long each stroke takes as at the speed the app came with (1), from
 * a third of that time to three times it. */
const PACE = 'kanly/pace'
export const loadPace = (): number => { try { const v = +(localStorage.getItem(PACE) ?? 1); return v >= 1 / 3.01 && v <= 3.01 ? v : 1 } catch { return 1 } }
export const savePace = (slow: number) => { try { slow === 1 ? localStorage.removeItem(PACE) : localStorage.setItem(PACE, String(slow)) } catch {} }

/** Whether a card's words have their readings over them. Off, a word shows its reading while a mouse is on it, and
 * once it is clicked or tapped (style.css, by data-kana on <html>). */
const KANA = 'kanly/kana'
export const loadKana = (): boolean => { try { return localStorage.getItem(KANA) !== '0' } catch { return true } }
export function applyKana(on: boolean) {
  if (on) document.documentElement.removeAttribute('data-kana')
  else document.documentElement.dataset.kana = 'off'
  try { on ? localStorage.removeItem(KANA) : localStorage.setItem(KANA, '0') } catch {}
}

/** Whether kana is practised between characters: the round of ten every six characters, and the kana due again
 * before a character (Learn.tsx). Off, only the kanji and hanzi are asked; the table of kana is still reached from
 * where it is offered. Read at the learn tab as it is set here (Settings.tsx). */
const PRACTICE = 'kanly/kana-practice'
export const loadPractice = (): boolean => { try { return localStorage.getItem(PRACTICE) !== '0' } catch { return true } }
export const savePractice = (on: boolean) => { try { on ? localStorage.removeItem(PRACTICE) : localStorage.setItem(PRACTICE, '0') } catch {} }

/** Whether the romaji stands under a Japanese reading, wherever one is said: on the card, in a question's options,
 * under a sentence, and in the tooltip of a reading. It is read where it was never set from the kana question asked
 * at the start (Kana.tsx, kanaKnown): said to read hiragana or katakana already, the romaji is off; not said, it is on,
 * the reading being shown in romaji as well as in kana. A search still answers romaji (Browse.tsx, rank): the letters
 * are matched against the reading whether or not it is shown. */
const ROM = 'kanly/romaji'
export const loadRomaji = (): boolean => { try { const v = localStorage.getItem(ROM); return v === null ? !kanaKnown() : v === '1' } catch { return true } }
export const saveRomaji = (on: boolean) => { try { localStorage.setItem(ROM, on ? '1' : '0') } catch {} }

/** Which Chinese script a word or sentence question asks in: traditional, simplified, or each question at random
 * (task 35). Kept in this browser (kanly/script). The data is keyed by the traditional form (hanzi.ts); a simplified
 * question shows the simplified form and stands on the same card (CARD_OF). Sentences print simplified with a
 * traditional form beside them where the course has one (Sentence.tsx, textOf). */
const SCRIPT = 'kanly/script'
export type Script = 'trad' | 'simpl' | 'rand'
export const loadScript = (): Script => { try { const v = localStorage.getItem(SCRIPT); return v === 'simpl' || v === 'rand' ? v : 'trad' } catch { return 'trad' } }
export const saveScript = (s: Script) => { try { s === 'trad' ? localStorage.removeItem(SCRIPT) : localStorage.setItem(SCRIPT, s) } catch {} }
/** The script a question asks in now: 'rand' picks traditional or simplified at random for each question (task 35). */
export const scriptNow = (): Script => { const s = loadScript(); return s === 'rand' ? (Math.random() < 0.5 ? 'trad' : 'simpl') : s }
/** The three, in the order they are offered (Settings.tsx). */
export const SCRIPTS: { s: Script; label: string; said: string }[] = [
  { s: 'trad', label: 'traditional', said: 'Chinese words and sentences in traditional characters' },
  { s: 'simpl', label: 'simplified', said: 'Chinese words and sentences in simplified characters' },
  { s: 'rand', label: 'random', said: 'each question picks traditional or simplified at random' },
]

/** Which way a question asks (task 36). Forward, as the app came with: the character is shown and its meaning or
 * reading is asked. Reversed: the meaning or reading is shown and the character is asked among four. The options are
 * the characters themselves when reversed; the readings and meanings offered never share the asked character's
 * (Quiz.tsx, meaningOptions / mandarinOptions / readingOptions), so a reversed question has one right answer among
 * them — no two offered read alike. Kept in this browser (kanly/direction); 'rand' picks one or the other per question. */
const DIRECTION = 'kanly/direction'
export type Direction = 'fwd' | 'rev' | 'rand'
export const loadDirection = (): Direction => { try { const v = localStorage.getItem(DIRECTION); return v === 'rev' || v === 'rand' ? v : 'fwd' } catch { return 'fwd' } }
export const saveDirection = (d: Direction) => { try { d === 'fwd' ? localStorage.removeItem(DIRECTION) : localStorage.setItem(DIRECTION, d) } catch {} }
export const directionNow = (): Direction => { const d = loadDirection(); return d === 'rand' ? (Math.random() < 0.5 ? 'fwd' : 'rev') : d }
export const DIRECTIONS: { d: Direction; label: string; said: string }[] = [
  { d: 'fwd', label: 'character first', said: 'the character is shown; its meaning and reading are asked' },
  { d: 'rev', label: 'English first', said: 'the meaning or reading is shown; the character is asked among four' },
  { d: 'rand', label: 'random', said: 'each question picks one or the other at random' },
]
