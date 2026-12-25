import { useEffect, useState } from 'react'
import { Progress } from './Progress'
import { Move } from './Move'
import { newSeed, save, type Store } from './srs'
import { load } from './past'
import type { Word } from './data'
import { Card, TipLayer, explain, hideTip } from './Card'
import { hovers, tapped } from './pointer'
import { Learn } from './Learn'
import { BEGINNER, mu, reach, reachSd } from './levels'
import { Browse } from './Browse'
import { Graph } from './Graph'
import { Reader } from './Reader'
import { About } from './About'
import { Kana } from './Kana'
import { TrySentence } from './Sentence'
import { Settings } from './Settings'
import { track } from './track'
import { applyUpdate } from './update'
import { loadAutoSpeak, saveAutoSpeak } from './speech'

type Tab = 'learn' | 'kanji' | 'graph' | 'reader' | 'kana' | 'about' | 'settings' | 'card' | 'try' | 'progress' | 'data'
const TABS: Tab[] = ['learn', 'kanji', 'graph', 'reader', 'kana', 'about']
/** Every screen of the app, for the drawer off the bar: the ones the bar shows and the ones it leaves out (progress,
 * settings, whose gear sits at the bar's right end). */
const SCREENS: { tab: Tab; label: string }[] = [
  { tab: 'learn', label: 'learn' },
  { tab: 'kanji', label: 'kanji' },
  { tab: 'graph', label: 'graph' },
  { tab: 'reader', label: 'reader' },
  { tab: 'kana', label: 'kana' },
  { tab: 'progress', label: 'progress' },
  { tab: 'data', label: 'data' },
  { tab: 'settings', label: 'settings' },
  { tab: 'about', label: 'about' },
]

export default function App() {
  const [store, setStore] = useState<Store>(load)
  // #analysis: the about tab's name until it was made to say what the app is; #review: a tab of its own until reviews joined the one stream
  const fromHash = () => (location.hash.slice(1).split('/')[0].replace(/^analysis$/, 'about').replace(/^review$/, 'learn') as Tab) || 'learn'
  const [tab, setTab] = useState<Tab>(fromHash)
  useEffect(() => { track('tab', { tab }); setPeek([]); applyUpdate() }, [tab])
  const [hash, setHash] = useState(location.hash)
  // the cards opened in the drawer, one from another, the last on show; word: the word a card was opened for (one
  // clicked in the reader), shown on top of it; say: the language the card says it in when revealed (a Chinese word's
  // kanji says the Mandarin, task 34)
  const [peek, setPeek] = useState<{ el: string; word?: Word; say?: 'jp' | 'zh' }[]>([])
  const [menu, setMenu] = useState(false)  // the drawer of every screen, off the bar
  const [now, setNow] = useState(Date.now())
  const [autoSpeak, setAutoSpeak] = useState(loadAutoSpeak)
  useEffect(() => saveAutoSpeak(autoSpeak), [autoSpeak])
  // a seed of its own for the queue's draw, fresh each opening (levels.ts newSeed): a level asked twice gives
  // different questions instead of the same ones every visit, while a session's questions stay put while answered
  useEffect(() => setStore(s => ({ ...s, seed: newSeed() })), [])
  useEffect(() => { save(store); applyUpdate() }, [store])  // saved first: a new version may load now
  useEffect(() => { if (fromHash() !== tab) history.replaceState(null, '', '#' + tab) }, [tab])
  useEffect(() => {
    const h = () => { setTab(fromHash()); setHash(location.hash) }
    addEventListener('hashchange', h)
    return () => removeEventListener('hashchange', h)
  }, [])
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 10_000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setPeek([]); setMenu(false) } }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [])

  const open = (el: string, word?: Word, say?: 'jp' | 'zh') => { hideTip(); track('open', { el, tab, ...(word && { word: word.w }), ...(say && { say }) }); setPeek(p => p[p.length - 1]?.el === el ? p : [...p, { el, word, say }]) }

  const top = peek[peek.length - 1]
  const can = reach(store, now), pct = { meaning: Math.round(can.meaning * 100), jp: Math.round(can.readingJp * 100), zh: Math.round(can.readingZh * 100) }
  /** A figure of the bar said in words, in the app's tooltip: under a mouse, or tapped. The figure carries the spread
   * of the answers it rests on (reachSd, in levels.ts): wide with two answers, narrow with eighty. The reading is
   * said by its language, since the two priors are fitted apart (levels.ts, pZh). */
  const SAY = { meaning: 'the meaning', reading: 'its Japanese reading', Mandarin: 'its Mandarin reading' } as const
  const says = (what: keyof typeof SAY, n: number) => {
    const words = `In a typical text, you know ${SAY[what]} of ${n}% of the kanji, ± ${Math.round(reachSd(store) * 100)}% on ${(store.answers ?? []).length} answers`
    return {
      onPointerEnter: (e: React.PointerEvent) => { if (hovers(e)) explain(e, 'reach ' + what, words, false) },
      onPointerLeave: (e: React.PointerEvent) => { if (hovers(e)) hideTip() },
      onClick: (e: React.MouseEvent) => { if (tapped()) explain(e, 'reach ' + what, words, true) },
    }
  }
  return (
    <div className="app">
      <header>
        {/* the drawer of every screen: the bar's own row is short, and progress and settings are not in it */}
        <button className={'menu-btn' + (menu ? ' on' : '')} onClick={() => setMenu(!menu)} aria-label="every screen" aria-expanded={menu}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
        <nav>
          {TABS.map(t => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}
        </nav>
        <div className="end">
          {/* how much of the kanji in text is known: by meaning (an idea), by reading (a voice) — and the reading of
              each language apart, the Japanese and the Mandarin, one speaker with the two figures beside it */}
          {(Object.keys(store.cards).length > 0 || mu(store) > BEGINNER) && (
            <span className="reach" role="img" aria-label={`Of the kanji in text you know the meaning of ${pct.meaning}%, its Japanese reading of ${pct.jp}% and its Mandarin reading of ${pct.zh}%`}>
              <span {...says('meaning', pct.meaning)}><svg viewBox="0 0 12 12" width="12" height="12"><path d="M4.3 8.3a3.6 3.6 0 1 1 3.4 0v1.2H4.3zM4.9 11.2h2.2" /></svg>{pct.meaning}%</span>
              <span className="voice">
                <svg viewBox="0 0 12 12" width="12" height="12"><path d="M1.5 4.6h1.9l2.8-2.3v7.4L3.4 7.4H1.5zM8.4 4.2a2.6 2.6 0 0 1 0 3.6M10 2.8a4.6 4.6 0 0 1 0 6.4" /></svg>
                <span className="v" {...says('reading', pct.jp)}><span className="lg">日</span>{pct.jp}%</span>
                <span className="v" {...says('Mandarin', pct.zh)}><span className="lg">中</span>{pct.zh}%</span>
              </span>
            </span>
          )}
          <button className={'gear' + (tab === 'settings' ? ' on' : '')} onClick={() => setTab('settings')} aria-label="settings">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">{/* six teeth about the centre of the box, where the hole is: tips at 8.3, 11.85° either side of each tooth's axis, roots at 5.95, 21.8° */}
              <path d="M9.79 6.48L10.3 3.88L13.7 3.88L14.21 6.48L15.68 7.32L18.18 6.46L19.89 9.41L17.89 11.15L17.89 12.85L19.89 14.59L18.18 17.54L15.68 16.68L14.21 17.52L13.7 20.12L10.3 20.12L9.79 17.52L8.32 16.68L5.82 17.54L4.11 14.59L6.11 12.85L6.11 11.15L4.11 9.41L5.82 6.46L8.32 7.32z" /><circle cx="12" cy="12" r="3" /></svg>
          </button>
        </div>
      </header>
      <main>
        {tab === 'learn' && <Learn store={store} setStore={setStore} open={open} autoSpeak={autoSpeak} />}
        {tab === 'kanji' && <Browse store={store} open={open} />}
        {tab === 'graph' && <Graph store={store} open={open} />}
        {tab === 'reader' && <Reader store={store} open={open} />}
        {tab === 'kana' && <Kana />}
        {tab === 'about' && <About open={open} />}
        {tab === 'card' && <Card key={hash} el={decodeURIComponent(hash.split('/')[1] ?? '日')} store={store} open={open} autoSpeak={autoSpeak} />}
        {tab === 'try' && <TrySentence key={hash} el={decodeURIComponent(hash.split('/')[1] ?? '学')} store={store} />}
        {tab === 'progress' && <Progress store={store} open={open} onReplace={setStore} />}
        {tab === 'data' && <Move store={store} />}
        {tab === 'settings' && <Settings store={store} onReplace={setStore} autoSpeak={autoSpeak} setAutoSpeak={setAutoSpeak} />}
      </main>
      <TipLayer />
      {menu && (
        <div className="drawer-bg" onClick={() => setMenu(false)}>
          <nav className="drawer" aria-label="every screen" onClick={e => e.stopPropagation()}>
            <h3>every screen</h3>
            {SCREENS.map(s => <button key={s.tab} className={tab === s.tab ? 'on' : ''} onClick={() => { setMenu(false); setTab(s.tab) }}>{s.label}</button>)}
            <button className="drawer-close" onClick={() => setMenu(false)}>close <span className="key">esc</span></button>
          </nav>
        </div>
      )}
      {top && (
        <div className="peek-bg" onClick={() => setPeek([])}>
          <aside className="peek" onClick={e => e.stopPropagation()}>
            <div className="peek-bar">
              <button disabled={peek.length < 2} onClick={() => setPeek(p => p.slice(0, -1))}>← back</button>
              <span className="trail">{peek.map(p => p.el).join(' › ')}</span>
              <button onClick={() => setPeek([])}>close</button>
            </div>
            <Card key={top.el} el={top.el} word={top.word} store={store} open={open} autoSpeak={autoSpeak} say={top.say} />
          </aside>
        </div>
      )}
    </div>
  )
}
