import { MEANING, type Store } from './srs'
import { track } from './track'
import { useEffect, useRef, useState } from 'react'
import { applyTheme, loadTheme, type Theme } from './theme'
import { BREADTH, HSK, LEVELS, T, interval, known, startAt, zStart } from './levels'
import { applyKana, DIRECTIONS, loadDirection, loadKana, loadPace, loadPractice, loadRomaji, loadScript, saveDirection, savePace, savePractice, saveRomaji, saveScript, SCRIPTS, type Direction, type Script } from './prefs'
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
 * and under them a number of one's own; then the Chinese level, so both can be set again after starting. A click on a
 * row, a level of Chinese, or Enter on a number sets them and closes the window; Escape or a click outside closes it
 * with nothing changed. */
function Levels({ set, setZh, close, begin }: { set: number; setZh: number; close: () => void; begin: (l: { mu: number; T: number; label?: string }, zh: number) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  const take = (l: { mu: number; T: number; label?: string }, zh: number) => { begin(l, zh); close() }
  const jp = LEVELS[Math.max(0, set)]  // the Japanese level stands while a Chinese one is picked
  return (
    <dialog className="levels" ref={ref} onClose={close} onClick={e => { if (e.target === ref.current) close() }}>
      <h3>Set your level</h3>
      <p className="said">How many kanji you know already, in each language. Your answers adjust both from there.</p>
      <table>
        <tbody>
          {LEVELS.map((l, i) => { const [name, n] = l.label.split(', '); return (
            <tr key={l.label} className={i === set ? 'on' : ''} onClick={() => take(l, setZh)}>
              <td><button>{name}</button></td><td>{n ?? 'none yet'}</td><td>{i === set && 'set'}</td>
            </tr>
          ) })}
          <tr>
            <td>your own number</td>
            <td><input className="num" type="number" min={0} max={2136} step={50} placeholder="1200" aria-label="about how many kanji you know"
              onKeyDown={e => { if (e.key === 'Enter' && e.currentTarget.value) take({ mu: +e.currentTarget.value, T }, setZh) }} /> kanji</td><td />
          </tr>
        </tbody>
      </table>
      <p className="said">And how much you know in Chinese.</p>
      <div className="run hsk">
        {[0, ...HSK].map(n => (
          <button key={n} className={'link' + (n === setZh ? ' on' : '')} onClick={() => take(jp, n)}>
            {n === 0 ? 'none yet' : `HSK ${n === 7 ? '7–9' : n}`}<span className="n">{n === 0 ? '' : ` ${zStart(n)} characters`}</span>
          </button>
        ))}
      </div>
      <button className="lk" onClick={close}>cancel</button>
    </dialog>
  )
}

/** One grid: what is set, in a column of grey labels that end where the controls begin; the controls, all starting on
 * one line and the dropdowns and sliders of one width; and after a control, in grey, what it is set to in words.
 * Two groups with space between: how the app looks and sounds, and what is asked; the progress kept is on the progress
 * tab and its moving between devices on the data tab (task 31). */
export function Settings({ store, onReplace, autoSpeak, setAutoSpeak }: { store: Store; onReplace: (s: Store) => void; autoSpeak: boolean; setAutoSpeak: (on: boolean) => void }) {
  const [theme, setTheme] = useState<Theme>(loadTheme)
  const [pace, setPace] = useState(loadPace)
  const [kana, setKana] = useState(loadKana)
  const [rom, setRom] = useState(loadRomaji)
  const [practice, setPractice] = useState(loadPractice)
  const [script, setScript] = useState<Script>(loadScript)
  const [dir, setDir] = useState<Direction>(loadDirection)
  const [l, setL] = useState<Lang>(() => lang())
  /** Another starting level, in either language: logged when it is another than the one set. The answers have moved
   * both frontiers, and setting a level says where belief starts again, so the fitted Chinese edge is dropped with it. */
  const begin = (l: { mu: number; T: number; label?: string }, zh: number) => {
    if (l.mu !== store.start?.mu || zh !== (store.zh ?? 0)) track('start', { mu: l.mu, zh, ...(l.label && { level: l.label.split(', ')[0] }), in: 'settings' })
    onReplace({ ...startAt(store, l), zh, zm: undefined })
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
      {/* which Chinese script a word or sentence question stands in: traditional, simplified, or each question at
          random (task 35). The reading, the pinyin and the meaning are the same in either. */}
      <span className="l">Chinese script</span>
      <span className="c">
        <span className="run">{SCRIPTS.map(x => <button key={x.s} className={'link' + (script === x.s ? ' on' : '')} onClick={() => { setScript(x.s); saveScript(x.s); track('script', { s: x.s, in: 'settings' }) }}>{x.label}</button>)}</span>
        <span className="said">{SCRIPTS.find(x => x.s === script)!.said}</span>
      </span>
      {/* which way a question asks: the character shown and its meaning or reading asked, or the reverse — the
          meaning or reading shown and the character asked among four; random picks per question (prefs.ts) */}
      <span className="l">Question direction</span>
      <span className="c">
        <span className="run">{DIRECTIONS.map(x => <button key={x.d} className={'link' + (dir === x.d ? ' on' : '')} onClick={() => { setDir(x.d); saveDirection(x.d); track('direction', { d: x.d, in: 'settings' }) }}>{x.label}</button>)}</span>
        <span className="said">{DIRECTIONS.find(x => x.d === dir)!.said}</span>
      </span>
      <span className="l">Read aloud</span>
      <span className="c">
        <Switch on={autoSpeak} label="read each new kanji aloud" flip={setAutoSpeak} />
        <span className="said">{autoSpeak ? 'each new kanji' : 'only when clicked'}</span>
      </span>

      <span className="l gap" {...tip('your level', 'How many kanji you know, and how sure: the answers so far leave it that many kanji either side (± on the right). While the interval is wide the questions are asked below the level and above it alike, so an answer tightens it from either side; as answers come in it narrows and the questions come from the level itself. The Chinese level says how many characters you have met in Chinese, and the answers move that edge too, whatever script is asked about (lang.ts).')}>Your level</span>
      <span className="c gap">
        {/* one run of text, so that the three stand on one line whatever their sizes */}
        <span className="run">{level(store)}{store.start && <span className="said">set to {listed >= 0 ? LEVELS[listed].label.split(', ')[0] : `${r10(store.start.mu)} kanji`}{store.zh ? `, HSK ${store.zh === 7 ? '7–9' : store.zh}` : ''}</span>}<button className="lk" onClick={() => setPick(true)}>change</button></span>
        {pick && <Levels set={store.start ? listed : 0} setZh={store.zh ?? 0} close={() => setPick(false)} begin={begin} />}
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

      {/* the progress kept here is not said twice: it is on the progress tab, with its charts, and moving it between
          devices is the data tab (task 31) */}
      <span className="l gap">Progress</span>
      <span className="c gap"><a href="#progress">what is kept here</a><span className="said">, in this browser only</span></span>
      <span className="l" />
      <span className="c acts">
        <a href="#data">export, import and history</a>
      </span>
    </div>
  )
}
