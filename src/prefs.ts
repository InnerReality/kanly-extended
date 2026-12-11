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
