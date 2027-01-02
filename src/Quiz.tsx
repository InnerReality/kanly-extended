import { useEffect, useMemo, useRef, useState } from 'react'
import { COMP, KANJI, hira, jpReadings, kunWord, romaji } from './data'
import { speak, spoken } from './speech'
import { loadRomaji } from './prefs'
import { confusions } from './siblings'
import { HANZI, speakZh } from './hanzi'
import { Trio } from './HanziCard'
import { levelOf } from './levels'
import { fmtKun, Glyph } from './Card'
import { Animated } from './Strokes'
import { confused } from './siblings'

/** null: not answered ("new to me" before it, or a part, which has no readings). */
/** picked: the options chosen (each an answer kanji); options: what was offered, meaning then reading; ms: time to each answer;
 * sib: which of what was offered was a confusion of the kanji asked (siblings.ts), the pairs worth keeping in the log;
 * rev: whether this quiz was asked reversed, reported so the caller can hold the kanji out of the stream (srs.ts). */
export type Result = { meaning: boolean | null; reading: boolean | null; mandarin?: boolean | null; picked: string[]; options?: string[][]; ms?: number[]; sib?: string[]; rev?: boolean }

const shuffle = <T,>(a: T[]) => a.map(x => [Math.random(), x] as const).sort((p, q) => p[0] - q[0]).map(p => p[1])
const words = (s: string) => s.toLowerCase().split(/[ ;,()]+/).filter(w => w.length > 2)
/** Everything a kanji is said to mean: an option sharing a word with these could pass for a synonym. */
const said = (c: string) => [KANJI[c].keyword, ...KANJI[c].also, ...(KANJI[c].means ?? []).map(m => m[0])]
const isOn = (r: string) => /^[ァ-ヶー]+$/.test(r)
const sound = (r: string) => hira(r.replace('.', ''))

/** Kanji that make good wrong answers for ch: its own confusions first (its look-alikes 待 for 持, its sisters 清 for
 * 情), then those sharing a part with it, then ones near it in difficulty. What cannot be a wrong answer is still
 * refused below — a synonym, the same radical, a reading the kanji shares — and a confusion refused there is passed
 * over for the next. A sister that reads as this kanji does cannot be offered for its reading: it would be right too. */
function rivals(ch: string, meaning = false): string[] {
  const k = KANJI[ch], lv = levelOf(ch)
  const near = (c: string) => Math.abs(levelOf(c) - lv)
  const parts = k.tree.kids.filter(t => !(meaning && t.radical)).map(t => t.el)
  const shape = new Set(parts.flatMap(p => COMP[p]?.usedIn ?? []).filter(c => c !== ch && near(c) < 700 && !(meaning && sameRadical(c, ch))))
  const level = Object.keys(KANJI).filter(c => c !== ch && !shape.has(c)).sort((a, b) => near(a) - near(b)).slice(0, 60)
  const conf = confusions(ch).map(x => x.ch).filter(c => KANJI[c] && c !== ch && !shape.has(c))
  return [...shuffle(conf), ...shuffle([...shape]), ...shuffle(level)]
}

const radical = (ch: string) => KANJI[ch].tree.kids.find(t => t.radical)?.el
const sameRadical = (a: string, b: string) => !!radical(a) && radical(a) === radical(b)

/** The right keyword and three others that cannot be mistaken for synonyms of it. */
export function meaningOptions(ch: string): string[] {
  const mine = new Set(said(ch).flatMap(words))
  const out = [ch]
  for (const c of rivals(ch, true)) {
    const o = KANJI[c]
    if (sameRadical(c, ch)) continue
    if (out.length === 4) break
    if (out.some(x => KANJI[x].keyword === o.keyword) || said(c).flatMap(words).some(w => mine.has(w))) continue
    out.push(c)
  }
  return shuffle(out)
}

/** The right reading profile and three of kanji that share none of its readings (nor each other's first one). */
export function readingOptions(ch: string): string[] {
  if (!jpReadings(ch).length) return [ch]  // no Japanese reading of its own for a word to read (jpReadings)
  const mine = new Set(jpReadings(ch).map(r => sound(r.r)))
  const out = [ch]
  for (const c of rivals(ch)) {
    if (out.length === 4) break
    if (!jpReadings(c).length) continue
    const rs = jpReadings(c).map(r => sound(r.r))
    if (rs.some(r => mine.has(r)) || out.some(x => sound(jpReadings(x)[0].r) === rs[0])) continue
    out.push(c)
  }
  return shuffle(out)
}

const bareP = (p: string) => p.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
/** The right Mandarin reading and three of characters that sound otherwise (not even the same syllable in another tone). */
export function mandarinOptions(ch: string): string[] {
  const mine = new Set(HANZI[ch].py.map(bareP))
  const out = [ch]
  for (const c of rivals(ch)) {
    if (out.length === 4) break
    const py = HANZI[c]?.py
    if (!py?.length || py.some(p => mine.has(bareP(p))) || out.some(x => bareP(HANZI[x].py[0]) === bareP(py[0]))) continue
    out.push(c)
  }
  return shuffle(out)
}

const fmtReading = (r: string) => isOn(r) ? r : fmtKun(r)

/** The reading asked inside one of the kanji's own words, and three others that cannot be it: the kanji's own
 * readings first, then those of kanji near it in difficulty and confused with it (rivals). */
export function kunOptions(ch: string, r: string): string[] {
  const mine = new Set([r])
  const out = [r]
  const pool = [...jpReadings(ch).map(x => sound(x.r)), ...rivals(ch).flatMap(c => jpReadings(c).map(x => sound(x.r)))]
  for (const p of pool) { if (out.length === 4) break; if (p && !mine.has(p)) { mine.add(p); out.push(p) } }
  return shuffle(out)
}

/** How a kanji sounds: its main readings with their share of use. */
export function Profile({ ch, cols, rom }: { ch: string; cols?: boolean; rom?: boolean }) {
  const rs = jpReadings(ch).filter((r, i) => i === 0 || r.share >= 0.05).slice(0, 3)
  return <span className={cols ? 'profile cols' : 'profile'}>{rs.map(({ r, share }) => <span key={r} className="rd">{fmtReading(r)}{rs.length > 1 && <span className="pct">{Math.round(share * 100)}%</span>}{rom && <span className="rj">{romaji(r)}</span>}</span>)}</span>
}

/** The kanji read inside one of its own words (data.ts, kunWord): the word shown with the readings of the characters
 * that are not it over them, and its reading in that word among four. Asked before the card in a review (Review.tsx);
 * it moves no memory — the answer is logged. "Not sure" (0) marks the reading and says it, as at a pronunciation
 * question; a wrong answer stays a moment so the right one can be read. */
export function KunQuiz({ el, onDone }: { el: string; onDone: (ok: boolean) => void }) {
  const kun = useMemo(() => kunWord(el), [el])
  const opts = useMemo(() => (kun ? kunOptions(el, kun.r) : []), [kun])
  const [flash, setFlash] = useState<string | null>(null)
  const pick = (c: string | null) => {
    if (!kun || flash) return
    if (c === null) { setFlash(el); speak(kun.r); setTimeout(() => { setFlash(null); onDone(false) }, 900); return }
    setFlash(c)
    setTimeout(() => { setFlash(null); onDone(c === kun.r) }, c === kun.r ? 280 : 900)
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const i = +e.key - 1
      if (i >= 0 && i < opts.length) pick(opts[i])
      else if (e.key === '0' || e.key === '?') pick(null)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })
  if (!kun) return null
  // the word as printed, with the reading of the characters that are not this one over them
  const fur = new Map(kun.w.furigana)
  return (
    <div className="quiz">
      <div className="prompt"><span className="kun-word">{[...kun.w.w].map((c, i) => fur.has(c) && c !== el ? <ruby key={i}>{c}<rt>{fur.get(c)}</rt></ruby> : c)}</span></div>
      <p className="sub">How is <span className="me">{el}</span> read here?</p>
      <div className="choices" key={kun.w.w}>
        {opts.map((r, i) => (
          <button key={r} className={'choice' + (flash && r === kun.r ? ' right' : flash === r ? ' wrong' : '')} onClick={() => pick(r)}>
            <span className="n">{i + 1}</span><span className="kw">{fmtReading(r)}</span>
          </button>
        ))}
        <button className="choice unknown" onClick={() => pick(null)}><span className="n">0</span><span className="kw">not sure</span></button>
      </div>
    </div>
  )
}

/** Ask the meaning among 4, then the reading among 4; a part is asked its meaning only. "not sure" ("forgot" in a
 * review) at a pronunciation question marks the right answer and says it aloud, and leaves it on screen a moment
 * before the question is answered; "new to me" before a new kanji goes straight on, there being nothing to recall. */
/** zh: ask the Mandarin reading after the meaning; jp: ask the Japanese reading (both by default, Mandarin first).
 * A Japanese reading is asked when there is one to ask: a character beyond jōyō whose Japanese words read it (禾 カ).
 * rom: whether the romaji stands under the readings offered, as set in settings (prefs.ts, loadRomaji).
 * The direction is drawn once per kanji, with no setting: forward, the character stands and its meaning or reading
 * is asked; reversed, the meaning or reading stands and the character is asked among four — the same pools, so the
 * right character is the one whose meaning or reading the question shows (no two offered read alike). Fixed per
 * kanji, not per stage, so a whole quiz is forward or reversed: a forward question of a kanji never sits beside a
 * reversed question of the same kanji. (A reversed quiz does show its kanji as the answer at each stage — inherent
 * to asking one character reversed across its stages.) The direction is reported with the answer (`rev`), and the
 * stream holds a kanji asked in reverse out for 5 to 8 questions (srs.ts, holdRev) — the gap is between questions,
 * not inside one quiz, which has no room for it. */
export function Quiz({ el, onDone, unknown = 'new to me', zh = true, jp: jpAsked = true, rom = loadRomaji() }: { el: string; onDone: (r: Result) => void; unknown?: string; zh?: boolean; jp?: boolean; rom?: boolean }) {
  const k = KANJI[el], jp = jpAsked && jpReadings(el).length > 0  // no Japanese reading of its own to ask
  const [meaning, setMeaning] = useState<string | null>(null)
  const [flash, setFlash] = useState<string | null>(null)  // the option just picked, shown right or wrong for a moment
  const askZh = zh && !!k && !!HANZI[el]?.py.length
  const opts = useMemo(() => k ? { m: meaningOptions(el), r: readingOptions(el), z: askZh ? mandarinOptions(el) : [] } : null, [el])
  // which of what is offered is a confusion of this kanji: logged with the answer, so the pairs can be compared later
  const sib = useMemo(() => (opts ? [...confused([...opts.m, ...opts.z, ...opts.r], el)] : []), [opts, el])
  const rev = useMemo(() => Math.random() < 0.5, [el])  // fixed per kanji: the whole quiz is forward or reversed
  // the direction goes with the answer: the caller holds this kanji out of the stream when the quiz was reversed
  const out = (r: Omit<Result, 'sib'>) => onDone({ ...r, rev, ...(sib.length && { sib }) })
  const [mand, setMand] = useState<string | null | undefined>(undefined)  // undefined: not asked yet; null: not sure
  const stage: 'meaning' | 'mandarin' | 'reading' = meaning === null ? 'meaning' : askZh && mand === undefined ? 'mandarin' : 'reading'
  const list = opts ? (stage === 'meaning' ? opts.m : stage === 'mandarin' ? opts.z : opts.r) : []
  const t0 = useRef(Date.now())
  const ms = useRef<number[]>([])
  /** What this question asks, said aloud: the Mandarin of a Mandarin question, the reading the card leads with for a
   * Japanese one (speech.ts). */
  const say = () => (stage === 'mandarin' ? speakZh(HANZI[el].t) : spoken(el))
  const pick = (c: string | null) => {
    if (flash) return
    ms.current.push(Date.now() - t0.current)
    if (c !== null) {
      setFlash(c)
      // a wrong answer stays a moment longer, so the right one can be read
      setTimeout(() => { setFlash(null); go(c) }, c === el ? 280 : 900)
    } else if (stage === 'meaning') go(null)
    else {
      // "not sure", "forgot": the right answer is marked and said, and left on screen a moment as on a wrong one,
      // so the question is answered by the pronunciation it asked for rather than skipped over
      setFlash(el)
      say()
      setTimeout(() => { setFlash(null); go(null) }, 900)
    }
  }
  const go = (c: string | null) => {
    if (stage === 'meaning') {
      if (c === null) return out({ meaning: null, reading: null, picked: [], options: [opts!.m], ms: ms.current })
      setMeaning(c)
      t0.current = Date.now()
      if (!askZh && !jp) out({ meaning: c === el, reading: null, picked: [c], options: [opts!.m], ms: ms.current })
    } else if (stage === 'mandarin') {
      if (c) speakZh(HANZI[el].t)
      if (!jp) return out({ meaning: meaning === el, reading: null, mandarin: c === null ? null : c === el, picked: [meaning!, ...(c ? [c] : [])], options: [opts!.m, opts!.z], ms: ms.current })
      setMand(c)
      t0.current = Date.now()
    } else out({ meaning: meaning === el, reading: c === null ? null : c === el, ...(askZh && { mandarin: mand === null ? null : mand === el }), picked: [meaning!, ...(mand ? [mand] : []), ...(c ? [c] : [])], options: [opts!.m, ...(askZh ? [opts!.z] : []), opts!.r], ms: ms.current })
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const i = +e.key - 1
      if (i >= 0 && i < list.length) pick(list[i])
      else if (e.key === '0' || e.key === '?') pick(null)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })
  return (
    <div className="quiz">
      {/* reversed: the meaning, the pinyin or the readings stand as the prompt and the characters are the options */}
      <div className="prompt">{rev
        ? <span className="revq">{stage === 'meaning' ? KANJI[el].keyword : stage === 'mandarin' ? HANZI[el].py.join(', ') : <Profile ch={el} cols rom={rom} />}</span>
        : HANZI[el] ? <Trio el={el} /> : <Animated key={el} el={el} />}</div>
      <p className="sub">{rev
        ? (stage === 'meaning' ? 'Which character means this?' : stage === 'mandarin' ? 'Which character is read this in Mandarin?' : 'Which character is read this in Japanese?')
        : (stage === 'meaning' ? 'What does it mean?' : stage === 'mandarin' ? 'How is it read in Mandarin?' : 'How is it read in Japanese?')}</p>
      {/* a new question, new buttons: one kept from the meaning question (the right answer is in both) would stay
          focused, and on a phone lit as if touched: the right reading, marked before any answer */}
      <div className="choices" key={stage}>
        {list.map((c, i) => (
          <button key={c} className={'choice' + (flash && c === el ? ' right' : flash === c ? ' wrong' : '')} onClick={() => pick(c)}>
            <span className="n">{i + 1}</span>
            {rev ? <span className="kw glyph"><Glyph el={c} /></span> : stage === 'meaning' ? <span className="kw">{KANJI[c].keyword}</span> : stage === 'mandarin' ? <span className="kw zpy">{HANZI[c].py.slice(0, 2).join(', ')}</span> : <Profile ch={c} cols rom={rom} />}
          </button>
        ))}
        <button className="choice unknown" onClick={() => pick(null)}>
          <span className="n">0</span>
          <span className="kw">{stage === 'meaning' ? unknown : 'not sure'}</span>
        </button>
      </div>
    </div>
  )
}

