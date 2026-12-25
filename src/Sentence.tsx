import './sentence.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { HANZI, LINES, TATOEBA, sayLine, type Line, type ZhWord } from './hanzi'
import { KANJI } from './data'
import type { Store } from './srs'
import { knows } from './Card'
import { loadRomaji, scriptNow } from './prefs'
import { lang, ofLine } from './lang'

const HAN = /[㐀-鿿]/
/** Each Chinese form (traditional, simplified) to its Japanese kanji, to ask whether a Chinese character is known. */
const JP = (() => {
  const m: Record<string, string> = {}
  for (const [el, h] of Object.entries(HANZI)) { m[h.t] ??= el; m[h.s] ??= el; m[el] = el }
  return m
})()
const shuffle = <T,>(a: T[]) => a.map(x => [Math.random(), x] as const).sort((p, q) => p[0] - q[0]).map(p => p[1])

const textOf = (l: Line) => l.c === 'cn' ? l.trad ?? l.text : l.text
const isKnown = (store: Store, c: string) => !!JP[c] && !!KANJI[JP[c]] && knows(store, JP[c])

/** The share of a line's characters known: a line is asked only when most are, the rest being the leeway. */
function knownShare(store: Store, l: Line) {
  const cs = [...textOf(l)].filter(c => HAN.test(c))
  return cs.length ? cs.filter(c => isKnown(store, c)).length / cs.length : 0
}

/** The word the line makes of this character, taken from the kanji's own Chinese words (hanzi.ts, zw): the most used
 * one the line actually contains, in whichever form the line prints it (traditional or simplified), with its pinyin
 * and gloss — or its Japanese reading and gloss where the line is Japanese (jp, jr, jg). 当时 in "当时，他身无分文。"
 * for 時: dāng shí, "then; at that time" — a meaning 時 does not have on its own. Undefined where the character
 * stands as a word of its own in the line, which is what a sentence question is asked of first (pickLine). */
export type Compound = { w: string; p: string; g: string; jp?: string; jr?: string; jg?: string }
export function compoundOf(l: Line, el: string): Compound | undefined {
  const t = textOf(l)
  const fit = (HANZI[el]?.zw ?? []).filter(w => t.includes(w.t) || t.includes(w.s)).sort((a, b) => b.f - a.f)
  const w = fit[0]
  if (!w) return undefined
  return { w: t.includes(w.t) ? w.t : w.s, p: w.p, g: w.g, ...(w.jp && { jp: w.jp, jr: w.jr, jg: w.jg }) }
}

/** A line to ask for a kanji: one of its Assimil lines, from either course, with at least three in four of its
 * characters known and a recording, the shorter ones first; null if none fits. A Japanese-only learner is offered no
 * Chinese line and a Chinese-only one no Japanese (lang.ts, ofLine).
 * A line where the character stands as a word of its own comes first (644 kanji have such a line, 1584 have none):
 * the sentence then asks about the character itself rather than about a compound whose meaning is not its own. Where
 * only compound lines exist the compound is shown with its reading and gloss on help and after a miss (compoundOf). */
export function pickLine(store: Store, el: string): string | null {
  const l = lang()
  // Assimil's own lines first (they have a recording); Tatoeba's when none fits
  const fit = (list: string[]) => list.filter(id => (LINES[id]?.a || LINES[id]?.tb) && LINES[id].en && knownShare(store, LINES[id]) >= 0.75 && ofLine(l, LINES[id].c))
  let ids = l === 'zh' ? [] : fit(HANZI[el]?.as ?? [])
  if (!ids.length) ids = fit(TATOEBA[el] ?? [])
  if (!ids.length) return null
  const short = ids
    .sort((a, b) => (compoundOf(LINES[a], el) ? 1 : 0) - (compoundOf(LINES[b], el) ? 1 : 0) || textOf(LINES[a]).length - textOf(LINES[b]).length)
    .slice(0, 6)
  return short[Math.floor(Math.random() * short.length)]
}

/** Three wrong meanings: other lines of the same course, of a like length, none sharing the right one's words. */
function others(id: string): string[] {
  const l = LINES[id], n = l.en.length
  const mine = new Set(l.en.toLowerCase().split(/\W+/).filter(w => w.length > 3))
  const pool = Object.entries(LINES).filter(([k, x]) => k !== id && x.c === l.c && x.en && x.en !== l.en
    && Math.abs(x.en.length - n) < Math.max(12, n * 0.4) && !x.en.toLowerCase().split(/\W+/).some(w => mine.has(w)))
  return shuffle(pool).slice(0, 3).map(([, x]) => x.en)
}

/** A Japanese line with its readings over the kanji runs that hold a kanji not yet known; known ones go bare. */
function JpText({ l, store, el }: { l: Line; store: Store; el: string }) {
  const out: React.ReactNode[] = []
  let i = 0, k = 0
  const t = l.text
  const plain = (s: string) => [...s].map(c => <span key={k++} className={HAN.test(c) && !isKnown(store, c) ? 'unk' : c === el ? 'me' : ''}>{c}</span>)
  for (const [base, r] of l.ruby ?? []) {
    const at = t.indexOf(base, i)
    if (at < 0) continue
    out.push(...plain(t.slice(i, at)))
    const help = [...base].some(c => HAN.test(c) && !isKnown(store, c))
    out.push(help ? <ruby key={k++} className="unk">{base}<rt>{r}</rt></ruby> : <span key={k++}>{plain(base)}</span>)
    i = at + base.length
  }
  out.push(...plain(t.slice(i)))
  return <>{out}</>
}

/** A sentence from the courses, heard and read; what it says is picked among four. Characters not yet known are shown
 * faint, with their reading over them (Japanese) or the whole line's pinyin under it (Chinese), and "help" shows the
 * reading of the whole line at no cost. A miss is answered with its pronunciation: the line's own reading, heard on
 * its button — the pinyin of a Chinese line, and of a Japanese one its romaji where the setting allows it (prefs.ts,
 * loadRomaji) or, where it does not, the readings in kana of the characters of the sentence that are not learned yet.
 * A miss is not held against the kanji: its own question follows, and that answer is the one that counts. "Not sure"
 * (0) marks the line it says and goes on the same way, as in the pronunciation quizzes. Where the line makes a word
 * of the character asked whose meaning is not its own (当时 dāng shí, "then", for 時), that word is shown with its
 * reading and gloss on help and after a miss (compoundOf), so the option can be reached from the word. */
export function SentenceQuiz({ id, el, store, onDone }: { id: string; el: string; store: Store; onDone: (right: boolean) => void }) {
  const l = LINES[id]
  const opts = useMemo(() => shuffle([l.en, ...others(id)]), [id])
  // the script this question stands in (task 35): traditional, simplified, or each line at random. A Chinese line
  // prints simplified with a traditional form beside it where the course has one; the reading and the meaning are
  // the same in either.
  const script = useMemo(() => scriptNow(), [id])
  const text = l.c === 'cn' ? (script === 'simpl' ? l.text : l.trad ?? l.text) : l.text
  const [picked, setPicked] = useState<string | null>(null)
  const [unsure, setUnsure] = useState(false)
  const [help, setHelp] = useState(false)
  const played = useRef(false)
  useEffect(() => { if (!played.current && (l.a || l.tb)) { played.current = true; sayLine(l) } }, [id])
  const unknown = [...text].some(c => HAN.test(c) && !isKnown(store, c))
  const pick = (o: string) => { if (!picked) setPicked(o) }
  /** Not sure: the line it says is marked and heard, and goes on as a miss — the kanji's own question follows, and
   * that answer is the one that counts, as in the pronunciation quizzes. */
  const unsureNow = () => { if (!picked && !unsure) { setUnsure(true); setPicked(l.en); sayLine(l) } }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat) return
      const i = +e.key - 1
      if (!picked && i >= 0 && i < opts.length) pick(opts[i])
      else if (!picked && (e.key === 'h' || e.key === '?')) setHelp(true)
      else if (!picked && e.key === '0') unsureNow()
      else if (picked && e.key === 'Enter') onDone(picked === l.en && !unsure)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })
  const right = !unsure && picked === l.en
  const miss = picked !== null && !right
  // the readings of a Japanese line's characters that are not learned yet, from its furigana: how the sentence reads them
  const unk = l.c === 'jp' ? (l.ruby ?? []).filter(([b]) => [...b].some(c => HAN.test(c) && !isKnown(store, c))).map(([b, r]) => `${b} ${r}`) : []
  // the line's own reading as text: the pinyin of a Chinese one; for a Japanese one its romaji where the setting allows
  // it, and where it does not the readings of its unlearned characters in kana, which is all there is to say then
  const rom = loadRomaji()
  const rd = l.c === 'cn' || rom ? l.rd : ''   // the line's own reading as text: pinyin, or the romaji where allowed
  const kana = unk.join(' · ')                 // the readings of its unlearned characters, in kana
  const said = rd || kana                      // what stands where the romaji is off, and what "show reading" says
  // the word the line makes of this character, with its reading and gloss: shown with the reading and after a miss,
  // since what the line says is the word's meaning and not the character's own (compoundOf)
  const comp = useMemo(() => compoundOf(l, el), [id, el])
  const compText = comp ? (l.c === 'jp' && comp.jp ? `${comp.jp} ${comp.jr} — ${comp.jg}` : `${comp.w} ${comp.p} — ${comp.g}`) : ''
  return (
    <div className="quiz sentence-quiz">
      <div className={'sprompt ' + l.c}>
        <button className="play" onClick={() => sayLine(l)} aria-label="play again">▶</button>
        <span className="stext">{l.c === 'jp' ? <JpText l={l} store={store} el={el} /> : [...text].map((c, i) => <span key={i} className={HAN.test(c) && !isKnown(store, c) ? 'unk' : ''}>{c}</span>)}</span>
      </div>
      {!miss && said && (help || (l.c === 'cn' && unknown)) && <p className="srd">{said}</p>}
      {(help || miss) && compText && <p className="srd comp">{compText}</p>}
      {miss && (
        <div className="srd said">
          <button className="play" disabled={!l.a && !l.tb} onClick={() => sayLine(l)} aria-label={l.a ? 'hear the recording' : 'hear it read aloud'}>{l.a || l.tb ? '▶' : '·'}</button>
          {rd && <span className="rdtext">{rd}</span>}
          {kana && <span className="rdunk">{kana}</span>}
        </div>
      )}
      <p className="sub">What does it say?</p>
      <div className="choices">
        {opts.map((o, i) => (
          <button key={o} className={'choice' + (picked && o === l.en ? ' right' : picked === o ? ' wrong' : '')} onClick={() => pick(o)}>
            <span className="n">{i + 1}</span><span className="kw">{o}</span>
          </button>
        ))}
        {!picked && <button className="choice unknown" onClick={unsureNow}><span className="n">0</span><span className="kw">not sure</span></button>}
      </div>
      <div className="grade">
        {!picked ? (said && !help && <button className="next quiet" onClick={() => setHelp(true)}>show reading <span className="key">H</span></button>)
          : <button className={'next ' + (right ? 'good' : 'bad')} onClick={() => onDone(right)}>{right ? 'next' : 'ask the kanji instead'} <span className="key">↵</span></button>}
      </div>
      {unknown && !picked && <p className="sub small">Faint characters aren’t learned yet: they come with their reading, and a miss here isn’t counted against you.</p>}
      {picked && l.notes?.length ? <div className="snotes">{l.notes.map((n, i) => <p key={i}>{n}</p>)}</div> : null}
    </div>
  )
}

/** A preview: the sentence question for a kanji, as a review would ask it (#try/学). */
export function TrySentence({ el, store }: { el: string; store: Store }) {
  const [id] = useState(() => pickLine(store, el))
  const [n, setN] = useState(0)
  if (!id) return <div className="empty">No line of {el} fits what is known yet.</div>
  return <div className="learn"><div className="review"><SentenceQuiz key={n} id={id} el={el} store={store} onDone={() => setN(n + 1)} /></div></div>
}
