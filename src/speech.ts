import { KANJI, RARE, hira, jpReadings, kata } from './data'
import { track } from './track'
import { NATIVE, nativeSay } from './tts'

const KEY = 'kanly/autoSpeak'
export const loadAutoSpeak = () => { try { return localStorage.getItem(KEY) !== '0' } catch { return true } }
export const saveAutoSpeak = (on: boolean) => { try { localStorage.setItem(KEY, on ? '1' : '0') } catch {} }

// A Japanese voice installed on the device (Kyoko, O-Ren on a Mac) works offline; the browser's own online voices
// (Google 日本語 in Chrome) need a connection, so they are taken only when there is no local one.
let voice: SpeechSynthesisVoice | undefined
const pick = () => {
  const ja = speechSynthesis.getVoices().filter(v => v.lang.replace('_', '-').startsWith('ja'))
  voice = ja.find(v => v.localService) ?? ja[0]
}
if (typeof speechSynthesis !== 'undefined') { pick(); speechSynthesis.addEventListener('voiceschanged', pick) }

let last = ''
let timer: ReturnType<typeof setTimeout> | undefined
export function speak(text: string) {
  if (NATIVE && text) { track('say', { text }); nativeSay(text, 'ja-JP', 0.85); return }
  if (!('speechSynthesis' in window) || !text) return
  clearTimeout(timer)
  // a click on what hovering is already saying would cut it off and start again ("ho… hō")
  if (hira(text) === last && (speechSynthesis.speaking || speechSynthesis.pending)) return
  last = hira(text)
  track('say', { text })
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'ja-JP'
  if (voice) u.voice = voice
  u.rate = 0.85
  speechSynthesis.speak(u)
}

/** What to say for a kanji: the word it makes on its own (月 つき, 本 ほん, which is not among its readings at all),
 * unless that reading is a rare one the card marks rare (的 マト, 4.5% against テキ 95.5%) — then its first reading,
 * the one the card leads with and the question asks. Nothing where no Japanese word reads the kanji (麼 ビ): its
 * reading comes from KANJIDIC alone, and there is no Japanese to say. */
export function spoken(ch: string): string {
  const k = KANJI[ch]
  if (!k) return ''
  const rs = jpReadings(ch)
  const a = k.alone
  const rare = !!a && rs.some(x => x.r === a.r && x.share < RARE)
  const r = a && !rare ? a.r : rs[0]?.r ?? ''
  return /^[ァ-ヶー]+$/.test(r) ? hira(r) : r.replace('.', '')
}

/** Say it when a mouse rests on it a moment, not when it only passes over (callers leave touches out: a tap is a click). */
export function hoverSay(text: string | null) {
  clearTimeout(timer)
  if (text) timer = setTimeout(() => speak(text), 250)
}
