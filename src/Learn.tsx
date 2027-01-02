import { useEffect, useMemo, useState } from 'react'
import { KANJI, ORDER, hasJp } from './data'
import { HANZI } from './hanzi'
import { answerZh, holdRev, meet, tickHold, type Kind, type Store } from './srs'
import { HSK, LEVELS, lam, mu, pOf, pZh, startAt, update, upcoming } from './levels'
import { confirms, graded } from './probe'
import { KINDS, ask, asks } from './words'
import { type Sib } from './siblings'
import { track } from './track'
import { LANGS, saveLang, type Lang } from './lang'
import { loadPractice } from './prefs'
import { Card, Glyph, KanjiTip, mainReadings } from './Card'
import { Quiz, type Result } from './Quiz'
import { Review } from './Review'
import { Drill, Kana, kanaDone, kanaDue, kanaStarted, roundScripts } from './Kana'

type Props = { store: Store; setStore: (s: Store) => void; open: (el: string) => void; autoSpeak: boolean }

/** One stream: what is asked is the item, new or seen before, with the most gain per effort (next, in levels.ts).
 * It is chosen when the one before is done and kept while it is being answered: the chances move with the clock.
 * At the bottom, the kinds of question (new, review, words), each on or off: the stream is what is left on. They are
 * there while a question is open and gone once it is answered (style.css): the room is the card's. */
export function Learn({ store, setStore, open, autoSpeak }: Props) {
  const [cur, setCur] = useState(() => ask(store, Date.now()))
  const [kana, setKana] = useState(kanaStarted)  // the kana level asked first; then the kanji and hanzi, with kana rounds between
  const [since, setSince] = useState(0)  // characters answered since the last kana round
  const [kanaRound, setKanaRound] = useState<string | null>(null)  // the character a kana round last came before
  const kanaReview = useMemo(() => kana ? kanaDue().length : 0, [kana, cur?.el])
  const learning = useMemo(() => kana && !kanaDone(), [kana, since])
  /** One question answered: its answer is saved and the next is drawn. A quiz asked reversed holds its kanji out of
   * the stream for 5 to 8 questions (srs.ts, holdRev), so the same answer is not asked again running; any other
   * question — forward, or of another kanji — counts the hold down. */
  const done = (s: Store, rev?: boolean) => { const t = rev ? holdRev(s, cur?.el ?? '') : tickHold(s); setStore(t); setCur(ask(t, Date.now())); setSince(n => n + 1) }
  /** The question on screen stays, unless its kind is the one turned off. */
  const toggle = (k: Kind) => {
    const s = { ...store, off: KINDS.filter(x => asks(store, x) === (x === k)) }
    track('kinds', { off: s.off })
    setStore(s)
    if (!cur || !asks(s, cur.kind)) setCur(ask(s, Date.now()))
  }
  const left = useMemo(() => upcoming(store, store.tau ?? 0), [store.cards, store.mu, store.T, store.tau])
  /** The level picked on the first screen. */
  const begin = (l: typeof LEVELS[number]) => { track('start', { mu: l.mu, level: l.label.split(', ')[0], in: 'learn' }); done(startAt(store, l)) }

  // kana practised between characters, as set in settings (prefs.ts, loadPractice): off, the table of kana is only
  // where it is reached from, and the stream asks kanji and hanzi alone
  const drills = loadPractice()
  if (drills && !kana) return <Kana gate onDone={() => setKana(true)} />
  // kana not all known yet: ten of them every six characters, the weaker script first; "later" puts it off
  if (drills && learning && since >= 6 && store.start) return <div className="learn"><p className="sub kana-round">10 kana between characters, until the table is green · <button className="link" onClick={() => setSince(0)}>later</button></p><Drill key={'round' + store.log.length} scripts={roundScripts()} size={10} round done={() => setSince(0)} /></div>
  // kana due again: once eight or more are, a short round of them comes before the next character
  if (drills && kanaReview >= 8 && kanaRound !== cur?.el) return <div className="learn"><p className="sub kana-round">{Math.min(kanaReview, 20)} kana to review first</p><Drill scripts={['hira', 'kata']} list={kanaDue().sort(() => Math.random() - 0.5)} done={() => setKanaRound(cur?.el ?? '')} /></div>
  if (!store.start && !Object.keys(store.cards).length) return <Start begin={(l, zh) => { track('start', { mu: l.mu, level: l.label.split(', ')[0], zh, in: 'learn' }); done({ ...startAt(store, l), zh }) }} />
  const then = left.filter(el => el !== cur?.el).slice(0, 8)
  return (
    <div className="learn">
      {!cur ? <div className="empty">{store.off?.length ? 'Nothing to ask.' : Object.keys(store.cards).length < ORDER.length ? 'Nothing to ask now.' : `All ${ORDER.length} items learned.`}</div>
        : cur.kind === 'probe' ? <Probe key={'probe' + cur.el + store.log.length} el={cur.el} learned={!!store.cards[cur.el]} zh={!!cur.zh} store={store} open={open} autoSpeak={autoSpeak} done={done} />
        : cur.kind === 'new' ? <Fresh key={cur.el} el={cur.el} hook={cur.hook} store={store} open={open} autoSpeak={autoSpeak} done={done} then={then} />
        : <Review key={cur.el + cur.kind + store.cards[cur.el]?.reps} id={cur.el} byWord={cur.kind === 'words'} store={store} open={open} autoSpeak={autoSpeak} done={done} />}
      {/* a click leaves the focus where it was (a field being typed in); a key on a toggle is the toggle's alone,
          not an answer to the question above */}
      <div className="kinds" onKeyDown={e => e.stopPropagation()}>
        {KINDS.map(k => <button key={k} role="switch" aria-checked={asks(store, k)} onMouseDown={e => e.preventDefault()} onClick={() => toggle(k)}>{k}</button>)}
      </div>
    </div>
  )
}

export type Item = Omit<Props, 'setStore'> & { done: (s: Store, rev?: boolean) => void }

/** Something never seen: a kanji is a quiz first (its meaning among four, then its reading among four), then its card;
 * what the quiz got right was known before, the rest is to learn. A part is shown at once. The next button sits at the
 * top right, above the card, so it is on the screen from the start and never below the fold; what comes next stays
 * under the card. */
function Fresh({ el, store, open, autoSpeak, done, then, hook }: Item & { el: string; then: string[]; hook?: Sib }) {
  const [res, setRes] = useState<Result | null>(null)
  const commit = () => {
    const meaning = !!res?.meaning, reading = !!res?.reading
    const fit = hasJp(el) ? update(store, el, meaning, reading) : {}
    const now = Date.now(), met = meet(store, el, now, meaning, reading, fit, pOf(store, el))
    done(res?.mandarin !== undefined ? answerZh(met, el, !!res.mandarin && meaning, now, pZh(store, el)) : met, res?.rev)
  }
  const shown = !!res || !KANJI[el]
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (shown && e.key === 'Enter' && !e.repeat) commit() }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  })
  return (
    <>
      {shown && <div className="actions top"><button className="next" onClick={commit}>next <span className="key">↵</span></button></div>}
      {shown
        ? <div className="revealed"><Card el={el} store={store} open={open} autoSpeak={autoSpeak} got={res ?? undefined} say={hasJp(el) ? undefined : 'zh'} /></div>
        : <Quiz el={el} onDone={r => { track('quiz', { in: 'learn', el, ...r, p: pOf(store, el), mu: mu(store), lam: lam(store), ...(hook && { sibling: hook }) }); setRes(r) }} />}
      <div className="actions">
        <span className="upcoming">then {then.map(x => <span key={x} className={KANJI[x] ? '' : 'partish'}><KanjiTip c={x} reading={mainReadings(x)} /></span>)}</span>
      </div>
    </>
  )
}

/** A kanji asked to test the prior: one of the level picked, coming between revisions at random intervals. What it
 * becomes depends on the estimate, which the probes themselves move — an iterative test. While the estimate still
 * stands at the level picked, the prior is right and the kanji is that level's own next one, so it is learned (a card,
 * in the stream); once the estimate has moved away, the answer is only a sample — no card, and the kanji comes back as
 * a probe after three repetition windows, not into the stream. A kanji already learned is asked as the SRS asks it.
 *
 * Nothing is said of it on the screen: it is a card like any other, and the level pick on the first screen is a probe
 * in the same sense — the prior it sets is what these answers test. */
function Probe({ el, store, open, autoSpeak, done, learned, zh }: Item & { el: string; learned: boolean; zh: boolean }) {
  const [res, setRes] = useState<Result | null>(null)
  const commit = () => {
    const now = Date.now(), meaning = !!res?.meaning, reading = !!res?.reading
    const fit = hasJp(el) ? update(store, el, meaning, reading) : {}
    track('probe', { in: 'learn', el, meaning, reading, learned, zh, stands: confirms(store), p: pOf(store, el), mu: mu(store) })
    done(graded(store, el, now, meaning, reading, fit, zh), res?.rev)
  }
  const shown = !!res || !KANJI[el]
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (shown && e.key === 'Enter' && !e.repeat) commit() }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  })
  return (
    <>
      {shown && <div className="actions top"><button className="next" onClick={commit}>next <span className="key">↵</span></button></div>}
      {shown
        ? <div className="revealed"><Card el={el} store={store} open={open} autoSpeak={autoSpeak} got={res ?? undefined} say={hasJp(el) ? undefined : 'zh'} /></div>
        : <Quiz el={el} onDone={r => { track('quiz', { in: 'learn', el, probe: true, ...r, p: pOf(store, el), mu: mu(store) }); setRes(r) }} />}
    </>
  )
}

/** How much is known already, in each language: a Japanese level (JLPT or kanji kentei) and a Chinese one (HSK 3.0);
 * either may be none yet. Both are asked whatever script is to be practised (lang.ts): turning Chinese off says what
 * is to be learned, not what is known, and a Chinese native who has turned it off still stands at an HSK level. A
 * character counts as known by meaning if either covers it, its reading in that language. */
function Start({ begin }: { begin: (l: typeof LEVELS[number], zh: number) => void }) {
  const [jp, setJp] = useState<typeof LEVELS[number]>(LEVELS[0])
  const [zh, setZh] = useState(0)
  const [l, setL] = useState<Lang>('both')  // which script is asked about: both until it is set (lang.ts)
  const pick = (on: boolean) => 'next' + (on ? ' picked' : '')
  const start = () => { saveLang(l); track('lang', { l, in: 'start' }); begin(jp, zh) }
  return (
    <div className="start">
      <p>Which would you learn?</p>
      <div className="langs">
        {LANGS.map(x => <button key={x.l} className={pick(l === x.l)} onClick={() => { setL(x.l); track('lang', { l: x.l, in: 'start' }) }}>{x.label}</button>)}
      </div>
      <p className="sub small">{LANGS.find(x => x.l === l)!.said}. It can be set again in settings.</p>
      <p>How much do you know already?</p>
      <div className="lists two">
        <div>
          <h3>Japanese</h3>
          <button className={pick(jp === LEVELS[0])} onClick={() => setJp(LEVELS[0])}>none yet</button>
          {['JLPT', 'kentei'].map(kind => LEVELS.filter(l => l.label.startsWith(kind)).map(l => (
            <button key={l.label} className={pick(jp === l)} onClick={() => setJp(l)}>{l.label.split(', ')[0].replace(/^(JLPT|kentei) /, '')}<span className="n">{l.label.split(', ')[1]}</span></button>
          )))}
        </div>
        <div>
          <h3>Chinese</h3>
          <button className={pick(zh === 0)} onClick={() => setZh(0)}>none yet</button>
          {HSK.map(n => <button key={n} className={pick(zh === n)} onClick={() => setZh(n)}>HSK {n === 7 ? '7–9' : n}<span className="n">{Object.values(HANZI).filter(h => h.hsk && h.hsk <= n).length} characters</span></button>)}
        </div>
      </div>
      <button className="next go" onClick={start}>start</button>
      <p className="sub small">A rough guess is fine. Each character's meaning is asked, then its Mandarin and its Japanese reading.</p>
      <p className="sub small">Can't read ひらがな (hiragana) or カタカナ (katakana) yet? See the <a href="#kana">kana table</a>.</p>
    </div>
  )
}
