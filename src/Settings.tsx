import { MEANING, empty, type Store } from './srs'
import { events, setEvents, track } from './track'
import { useEffect, useRef, useState } from 'react'
import { applyTheme, loadTheme, type Theme } from './theme'
import { BREADTH, LEVELS, T, interval, known, startAt } from './levels'
import { applyKana, loadKana, loadPace, loadPractice, loadRomaji, savePace, savePractice, saveRomaji } from './prefs'
import { LANGS, lang, saveLang, type Lang } from './lang'
import { explain, hideTip } from './Card'
import { hovers, tapped } from './pointer'

const r10 = (x: number) => Math.max(0, Math.round(x / 10) * 10)
/** The level now: how many kanji are known, each card by its chance of recall and the rest by the chance it was known
 * before the first card (known, in levels.ts); by meaning and by reading where the two are ten kanji or more apart;
 * and how sure it is, the spread of the answers so far either side of it (interval, in levels.ts): two answers leave
 * it wide, eighty narrow it. */
const level = (s: Store) => {
  const { meaning: m, readingJp: r } = known(s)
  const { sd, n } = interval(s)
  const base = Math.abs(m - r) < 10 ? `about ${r10((m + r) / 2)} kanji` : `about ${r10(m)} kanji by meaning, ${r10(r)} by reading`
  return `${base}, ± ${r10(sd)} on ${n} answers`
}

/** A setting explained in the app's tooltip: under a mouse, or tapped. */
const tip = (name: string, words: string) => ({
  onPointerEnter: (e: React.PointerEvent) => { if (hovers(e)) explain(e, name, words, false) },
  onPointerLeave: (e: React.PointerEvent) => { if (hovers(e)) hideTip() },
  onClick: (e: React.MouseEvent) => { if (tapped()) explain(e, name, words, true) },
})

/** A thing on or off, drawn as the kinds of question are on the learn tab. */
const Switch = ({ on, flip, label }: { on: boolean; flip: (on: boolean) => void; label: string }) =>
  <button className="sw" role="switch" aria-checked={on} aria-label={label} onClick={() => flip(!on)} />

/** A window to set the level in: the official lists as a table, from the fewest kanji to the most, the one set marked,
 * and under them a number of one's own. A click on a row, or Enter on a number, sets it and closes the window; Escape
 * or a click outside closes it with nothing changed. */
function Levels({ set, close, begin }: { set: number; close: () => void; begin: (l: { mu: number; T: number; label?: string }) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  const take = (l: { mu: number; T: number; label?: string }) => { begin(l); close() }
  return (
    <dialog className="levels" ref={ref} onClose={close} onClick={e => { if (e.target === ref.current) close() }}>
      <h3>Set your level</h3>
      <p className="said">About how many kanji you know already. Your answers adjust it from there.</p>
      <table>
        <tbody>
          {LEVELS.map((l, i) => { const [name, n] = l.label.split(', '); return (
            <tr key={l.label} className={i === set ? 'on' : ''} onClick={() => take(l)}>
              <td><button>{name}</button></td><td>{n ?? 'none yet'}</td><td>{i === set && 'set'}</td>
            </tr>
          ) })}
          <tr>
            <td>your own number</td>
            <td><input className="num" type="number" min={0} max={2136} step={50} placeholder="1200" aria-label="about how many kanji you know"
              onKeyDown={e => { if (e.key === 'Enter' && e.currentTarget.value) take({ mu: +e.currentTarget.value, T }) }} /> kanji</td><td />
          </tr>
        </tbody>
      </table>
      <button className="lk" onClick={close}>cancel</button>
    </dialog>
  )
}

/** One grid: what is set, in a column of grey labels that end where the controls begin; the controls, all starting on
 * one line and the dropdowns and sliders of one width; and after a control, in grey, what it is set to in words.
 * Three groups with space between: how the app looks and sounds, what is asked, and the progress kept. */
export function Settings({ store, onReplace, autoSpeak, setAutoSpeak }: { store: Store; onReplace: (s: Store) => void; autoSpeak: boolean; setAutoSpeak: (on: boolean) => void }) {
  const [theme, setTheme] = useState<Theme>(loadTheme)
  const [pace, setPace] = useState(loadPace)
  const [kana, setKana] = useState(loadKana)
  const [rom, setRom] = useState(loadRomaji)
  const [practice, setPractice] = useState(loadPractice)
  const [l, setL] = useState<Lang>(() => lang())
  /** Another starting level, off the list or a number of one's own: logged when it is another than the one set. */
  const begin = (l: { mu: number; T: number; label?: string }) => {
    if (l.mu !== store.start?.mu) track('start', { mu: l.mu, ...(l.label && { level: l.label.split(', ')[0] }), in: 'settings' })
    onReplace(startAt(store, l))
  }
  const care = store.care ?? MEANING
  const listed = LEVELS.findIndex(l => l.mu === store.start?.mu)
  // the level is shown as it is now, with what it was set to; the table to set it from opens in a window of its own
  const [pick, setPick] = useState(false)
  // the slider's middle is the speed the app came with; each end three times slower or faster, in steps of equal ratio
  const at = -Math.log(pace) / Math.log(3)
  return (
    <div className="settings">
      <span className="l">Colours</span>
      <span className="c">
        <select value={theme} aria-label="colours" onChange={e => { const t = e.target.value as Theme; setTheme(t); applyTheme(t) }}>
          <option value="system">as the system</option>
          <option value="light">light</option>
          <option value="dark">dark</option>
        </select>
      </span>
      <span className="l">Drawing speed</span>
      <span className="c">
        <input type="range" min={-1} max={1} step={0.1} value={at} aria-label="how fast a kanji is drawn"
          onChange={e => { const slow = +e.target.value === 0 ? 1 : 3 ** -e.target.value; setPace(slow); savePace(slow) }} onPointerUp={() => track('pace', { slow: +pace.toFixed(2) })} />
        <span className="said">{Math.abs(at) < 0.05 ? 'normal' : `${(pace < 1 ? 1 / pace : pace).toFixed(1)}× ${pace < 1 ? 'faster' : 'slower'}`}</span>
      </span>
      <span className="l">Word readings</span>
      <span className="c">
        <Switch on={kana} label="the reading above each word of a card" flip={on => { setKana(on); applyKana(on); track('kana', { on }) }} />
        <span className="said">{kana ? 'shown above each word' : 'hidden until the word is hovered or tapped'}</span>
      </span>
      {/* the kana practised between characters: off, the learn tab asks only kanji and hanzi, and the table of kana
          is still where it is offered (Learn.tsx) */}
      <span className="l">Kana practice</span>
      <span className="c">
        <Switch on={practice} label="kana practised between characters" flip={on => { setPractice(on); savePractice(on); track('practice', { on }) }} />
        <span className="said">{practice ? 'a round of ten between characters, and due kana before a character' : 'skipped: only the kanji and hanzi are asked'}</span>
      </span>
      <span className="l">Romaji</span>
      <span className="c">
        <Switch on={rom} label="the romaji of a Japanese reading" flip={on => { setRom(on); saveRomaji(on); track('romaji', { on }) }} />
        <span className="said">{rom ? 'on the card, in a question, and under a sentence' : 'the readings in kana only'}</span>
      </span>
      {/* which script is asked about: what a review asks, which words and lines are offered, which rows a card shows
          and what it says aloud (lang.ts). Asked at the start (Learn.tsx, Start); set here as well */}
      <span className="l">Asked about</span>
      <span className="c">
        <span className="run">{LANGS.map(x => <button key={x.l} className={'link' + (l === x.l ? ' on' : '')} onClick={() => { setL(x.l); saveLang(x.l); track('lang', { l: x.l, in: 'settings' }) }}>{x.label}</button>)}</span>
        <span className="said">{LANGS.find(x => x.l === l)!.said}</span>
      </span>
      <span className="l">Read aloud</span>
      <span className="c">
        <Switch on={autoSpeak} label="read each new kanji aloud" flip={setAutoSpeak} />
        <span className="said">{autoSpeak ? 'each new kanji' : 'only when clicked'}</span>
      </span>

      <span className="l gap" {...tip('your level', 'How many kanji you know, and how sure: the answers so far leave it that many kanji either side (± on the right). While the interval is wide the questions are asked below the level and above it alike, so an answer tightens it from either side; as answers come in it narrows and the questions come from the level itself.')}>Your level</span>
      <span className="c gap">
        {/* one run of text, so that the three stand on one line whatever their sizes */}
        <span className="run">{level(store)}{store.start && <span className="said">set to {listed >= 0 ? LEVELS[listed].label.split(', ')[0] : `${r10(store.start.mu)} kanji`}</span>}<button className="lk" onClick={() => setPick(true)}>change</button></span>
        {pick && <Levels set={store.start ? listed : 0}close={() => setPick(false)} begin={begin} />}
      </span>
      <span className="l" {...tip('next kanji', 'Each kanji by how often it appears in text, over the effort to learn it; more variety spreads the order, a little slower, and brings in kanji confused with ones known already (待 beside 持, 清 beside 情).')}>Next kanji</span>
      <span className="c">
        <select value={store.tau ?? 0} aria-label="which kanji comes next" onChange={e => onReplace({ ...store, tau: +e.target.value })}>
          {BREADTH.map(b => <option key={b.tau} value={b.tau}>{b.label}</option>)}
        </select>
      </span>
      <span className="l">Review by</span>
      <span className="c">
        <input type="range" min={0} max={100} step={1} value={Math.round((1 - care) * 100)} aria-label="how much the reading counts in when a kanji is asked again"
          onChange={e => onReplace({ ...store, care: 1 - +e.target.value / 100 })} onPointerUp={() => track('care', { meaning: care })} />
        <span className="said">meaning {Math.round(care * 100)}%, reading {100 - Math.round(care * 100)}%</span>
      </span>

      <span className="l gap">Progress</span>
      <span className="c gap"><span><a href="#kanji/seen">{Object.keys(store.cards).length} kanji and parts seen</a><span className="said">, {store.log.length} reviews, {events().length} answers and clicks</span></span></span>
      <span className="l">Saved</span>
      <span className="c">
        <span className="said">on this device only, in this browser; to move it to another, export a .kanly file here and import it there</span>
      </span>
      <span className="l" />
      <span className="c acts">
        <a href="#progress">export, import and history</a>
        <button className="bad" onClick={() => { if (confirm('Forget all progress?')) { onReplace(empty()); setEvents([]) } }}>reset</button>
      </span>
    </div>
  )
}
