import rawH from './data/hanzi.json'
import rawZ from './data/zhfreq.json'
import rawT from './data/tatoeba.json'
import { speak } from './speech'
import { NATIVE, nativeSay } from './tts'

/** A Chinese word with this character: traditional, simplified, pinyin, gloss, uses per million; jp: the same word in Japanese. */
export type ZhWord = { t: string; s: string; p: string; g: string; f: number; jp?: string; jr?: string; jg?: string }
/** The Chinese layer of a kanji: its traditional (Taiwan) and simplified forms, Mandarin readings, words, Assimil lines. */
export type Hanzi = { t: string; s: string; py: string[]; zw: ZhWord[]; jz?: Record<string, { t: string; s: string; p: string; g: string }>; as: string[]; hsk?: number }
/** A line of an Assimil lesson: course, lesson, k 'e' for an exercise, text as printed (simplified for Chinese),
 * trad, reading (pinyin or romaji), English, ruby (furigana), a: its audio clip, notes. */
export type Line = { c: 'cn' | 'jp'; L: number; k: string; text: string; trad?: string; rd: string; en: string; ruby?: [string, string][]; a?: string; notes?: string[]; tb?: boolean; cr?: [number, string, string] }

export const HANZI = rawH as unknown as Record<string, Hanzi>
/** How often each character Kanly teaches is written in Chinese, a share of all characters written
 * (scripts/build_zhfreq.py, wordfreq over subtitles, web pages, news, books and Wikipedia) — the same measure as the
 * Japanese freq of kanji.json, on the Chinese side. A character the dictionary does not know has none. */
export const ZFREQ = rawZ as Record<string, number>
/** The Chinese order: the characters by how often they are written, the most used first, as ranks. Ranks make the
 * density of states flat, as on the Japanese side, so a frontier is a position in it. A character without a Chinese
 * frequency stands past the end of the order. */
export const ZORD = Object.keys(ZFREQ).filter(c => ZFREQ[c] > 0).sort((a, b) => ZFREQ[b] - ZFREQ[a])
const ZRANK = new Map(ZORD.map((c, i) => [c, i]))
export const zRankOf = (el: string) => ZRANK.get(el) ?? ZORD.length
/** The course's own lines and recordings are private: they live in src/data/private/ (not in the public copy) and the
 * app works without them. */
const PRIVATE = import.meta.glob('./data/private/*.json', { eager: true, import: 'default' }) as Record<string, unknown>
const rawA = (PRIVATE['./data/private/assimil.json'] ?? {}) as Record<string, Line>
const PACK = (PRIVATE['./data/private/audiopack.json'] ?? {}) as Record<string, [string, number, number]>
export const LINES: Record<string, Line> = { ...rawA }
// a card's course lines, those of them that are here
for (const h of Object.values(HANZI)) h.as = (h.as ?? []).filter(id => id in rawA)
/** Tatoeba sentences (CC BY 2.0 FR) for the cards with no Assimil line in a language: two of each at most, the easiest first. */
const T = rawT as unknown as { lines: Record<string, Line>; cards: Record<string, string[]> }
for (const [id, l] of Object.entries(T.lines)) LINES[id] = { ...l, tb: true, L: 0, k: '' }
/** A card's Tatoeba sentences, in the languages its course lines leave out. */
export const TATOEBA: Record<string, string[]> = {}
for (const [el, ids] of Object.entries(T.cards)) {
  const has = new Set((HANZI[el]?.as ?? []).map(id => LINES[id].c))
  const keep = ids.filter(id => !has.has(LINES[id].c))
  if (keep.length) TATOEBA[el] = keep
}
/** Say a line: its recording, or the device's voice for a Tatoeba one. */
export function sayLine(l: Line) {
  if (l.a) play(l.a)
  else if (l.c === 'cn') speakZh(l.trad ?? l.text)
  else speak(l.text)
}
/** The card a Chinese character belongs to: 們 is 們's own, 這 its own, 個 and 个 are 個's (by traditional and simplified form). */
export const CARD_OF = new Map<string, string>()
for (const [c, h] of Object.entries(HANZI)) for (const x of [c, h.t, h.s]) if (!CARD_OF.has(x)) CARD_OF.set(x, c)

let zhVoice: SpeechSynthesisVoice | undefined
const pick = () => {
  const vs = speechSynthesis.getVoices().filter(v => /^zh[-_](TW|Hant)/i.test(v.lang))
  const any = speechSynthesis.getVoices().filter(v => v.lang.startsWith('zh'))
  zhVoice = vs.find(v => v.localService) ?? vs[0] ?? any.find(v => v.localService) ?? any[0]
}
if (typeof speechSynthesis !== 'undefined') { pick(); speechSynthesis.addEventListener('voiceschanged', pick) }
let zhHover: ReturnType<typeof setTimeout> | undefined
/** Say it when a mouse rests on it a moment, not when it only passes over: as a Japanese reading does (speech.ts hoverSay). */
export function hoverSayZh(text: string | null) {
  clearTimeout(zhHover)
  if (text) zhHover = setTimeout(() => speakZh(text), 250)
}
/** Says Chinese text with a Taiwanese voice where the device has one. */
export function speakZh(text: string) {
  if (NATIVE && text) { nativeSay(text, 'zh-TW', 0.85); return }
  if (!('speechSynthesis' in window) || !text) return
  if (!zhVoice) pick()  // voices may have loaded since the first pick
  // no Chinese voice: the browser would fall back to the default (often the Japanese voice here),
  // so stay silent rather than read Chinese with a Japanese pronunciation
  if (!zhVoice) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'zh-TW'
  u.voice = zhVoice
  u.rate = 0.85
  speechSynthesis.speak(u)
}

let playing: HTMLAudioElement | null = null
/** Plays a clip of the course recording; a second press stops it. */
const packs: Record<string, Promise<ArrayBuffer>> = {}
/** A clip's own file, or its bytes cut from its lesson's pack (one file per lesson, where files are counted). */
async function clipUrl(src: string): Promise<string> {
  const at = location.protocol === 'file:' ? undefined : PACK[src]  // opened from a folder: the clips themselves
  if (!at) return import.meta.env.BASE_URL + src
  const [pack, a, b] = at
  try {
    packs[pack] ??= fetch(import.meta.env.BASE_URL + pack).then(r => { if (!r.ok) throw new Error(pack); return r.arrayBuffer() })
    return URL.createObjectURL(new Blob([(await packs[pack]).slice(a, b)], { type: 'audio/mpeg' }))
  } catch { delete packs[pack]; return import.meta.env.BASE_URL + src }
}
/** 30 ms of silence (8 kHz, 8-bit WAV). */
const SILENT = 'data:audio/wav;base64,UklGRhQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YfAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIA='
export function play(src: string) {
  if (playing && !playing.paused && playing.dataset.src === src) { playing.pause(); return }
  playing?.pause()
  const a = playing = new Audio(SILENT)
  a.dataset.src = src
  a.play().catch(() => {})  // started inside the tap, so the element may play once its clip has come (Safari)
  clipUrl(src).then(u => { if (playing !== a) return; a.src = u; a.play().catch(() => {}) })
}
