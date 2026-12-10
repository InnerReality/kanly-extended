import { useEffect, useRef, useState } from 'react'
import { kata, reads, romaji } from './data'
import { speak } from './speech'

const ROWS = ['あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの', 'はひふへほ', 'まみむめも', 'や・ゆ・よ', 'らりるれろ', 'わ・・・を', 'ん・・・・']
const VOICED = ['がぎぐげご', 'ざじずぜぞ', 'だぢづでど', 'ばびぶべぼ', 'ぱぴぷぺぽ']
const YOON = ['きゃきゅきょ', 'しゃしゅしょ', 'ちゃちゅちょ', 'にゃにゅにょ', 'ひゃひゅひょ', 'みゃみゅみょ', 'りゃりゅりょ', 'ぎゃぎゅぎょ', 'じゃじゅじょ', 'びゃびゅびょ', 'ぴゃぴゅぴょ']
const cells = (rows: string[], size: number) => rows.flatMap(r => size === 1 ? [...r] : r.match(/../g)!).filter(k => k !== '・')
/** The kana in the order they are taught: the basic 46, then voiced, then combined; a later group opens when most of the one before is known. */
const GROUPS = [cells(ROWS, 1), cells(VOICED, 1), cells(YOON, 2)]
const SIZE = 20, SESSION = SIZE, FAST = 4000

type Script = 'hira' | 'kata'
/** Per kana (as hiragana, with the script): s, quick right answers in a row; seen, ever asked; t, when last asked;
 * iv, in days, how long until a known kana is due again (doubled and more by each quick right answer, gone with a miss). */
type Mem = Record<string, { s: number; seen: number; t?: number; iv?: number }>
const DAY = 86_400_000
/** The level picked for kana: which scripts were said to be known already, each kana then checked once. */
type Level = { hira: boolean; kata: boolean }
const LKEY = 'kanly/kana-level'
const loadLevel = (): Level | null => { try { return JSON.parse(localStorage.getItem(LKEY) ?? 'null') } catch { return null } }
const saveLevel = (l: Level) => { try { localStorage.setItem(LKEY, JSON.stringify(l)) } catch {} }
const KEY = 'kanly/kana-drill'
// kept under kanly/kana before, which is also the setting for kana readings (prefs.ts): moved once
try { const old = localStorage.getItem('kanly/kana'); if (old?.startsWith('{')) { if (!localStorage.getItem(KEY)) localStorage.setItem(KEY, old); localStorage.removeItem('kanly/kana') } } catch {}
const loadMem = (): Mem => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} } }
const saveMem = (m: Mem) => { try { localStorage.setItem(KEY, JSON.stringify(m)) } catch {} }
const id = (k: string, sc: Script) => sc + ':' + k
const known = (m: Mem, k: string, sc: Script) => (m[id(k, sc)]?.s ?? 0) >= 2
const show = (k: string, sc: Script) => sc === 'kata' ? kata(k) : k

/** The kana open to a script: each group once 90% of the group before is known. */
function open(m: Mem, sc: Script): string[] {
  if (loadLevel()?.[sc]) return GROUPS.flat()  // said to be known: all of it, each checked once
  const out: string[] = []
  for (const g of GROUPS) {
    out.push(...g)
    if (g.filter(k => known(m, k, sc)).length < g.length * 0.9) break
  }
  return out
}

const ALL = (): [string, Script][] => (['hira', 'kata'] as Script[]).flatMap(sc => GROUPS.flat().map(k => [k, sc] as [string, Script]))
/** Every kana of both scripts known: the whole table green. */
/** The kana level question answered (or kana practised): the kanji and hanzi are open from then on. */
export const kanaStarted = () => !!loadLevel() || Object.keys(loadMem()).length > 0
/** Whether kana were said to be read already at the first question. It is also how the romaji under a reading is
 * decided (prefs.ts): kana read, the romaji is a second way of saying what the kana already say, so it is off. */
export const kanaKnown = () => { const l = loadLevel(); return !!l && (l.hira || l.kata) }
/** The scripts of a round between characters: the weaker one first (katakana, for who reads hiragana). */
export const roundScripts = (): Script[] => { const m = loadMem(), n = (sc: Script) => ALL().filter(([k, s]) => s === sc && known(m, k, sc)).length; return n('kata') < n('hira') || loadLevel()?.hira && !loadLevel()?.kata ? ['kata', 'hira'] : ['hira', 'kata'] }
export const kanaDone = () => { const m = loadMem(); return ALL().every(([k, sc]) => known(m, k, sc)) }
/** Known kana whose time has come round again. */
export const kanaDue = (now = Date.now()) => { const m = loadMem(); return ALL().filter(([k, sc]) => { const e = m[id(k, sc)]; return known(m, k, sc) && e.t && now - e.t > (e.iv ?? 1) * DAY }) }

/** A session: the weak and unseen kana first (at most ten new ones), then known ones to keep them, shuffled a little. */
function pick(m: Mem, scripts: Script[], SESSION = SIZE, checkFirst = true): [string, Script][] {
  const all = scripts.flatMap(sc => open(m, sc).map(k => [k, sc] as [string, Script]))
  const lv = loadLevel()
  const check = all.filter(([k, sc]) => lv?.[sc] && !m[id(k, sc)]?.seen)
  if (check.length && checkFirst) return check.sort(() => Math.random() - 0.5).slice(0, SESSION)
  const seenWeak = all.filter(([k, sc]) => m[id(k, sc)]?.seen && !known(m, k, sc))
  // a round between characters: the first script's weak and new kana before any check of the ones said known
  const fresh = all.filter(([k, sc]) => !m[id(k, sc)]?.seen && (checkFirst || !lv?.[sc])).slice(0, 10)
  const kept = all.filter(([k, sc]) => known(m, k, sc)).sort(() => Math.random() - 0.5)
  const list = [...seenWeak, ...fresh, ...(checkFirst ? [] : check)].slice(0, SESSION)
  for (const x of kept) { if (list.length >= SESSION) break; list.push(x) }
  // fewer than a session open (the very start): ask the new ones twice
  for (let i = 0; list.length < Math.min(SESSION, all.length * 2) && i < 40; i++) list.push(list[i % list.length])
  return list.sort(() => Math.random() - 0.5)
}

export function Drill({ scripts, list, size = SESSION, round = false, done }: { scripts: Script[]; list?: [string, Script][]; size?: number; round?: boolean; done: (r: { right: number; asked: number; ms: number }) => void }) {
  const [mem, setMem] = useState(loadMem)
  const [queue, setQueue] = useState(() => list?.length ? list.slice(0, size) : pick(loadMem(), scripts, size, !round))
  const [i, setI] = useState(0)
  const [typed, setTyped] = useState('')
  const [miss, setMiss] = useState(false)
  const [right, setRight] = useState(0)
  const start = useRef(Date.now()), shown = useRef(Date.now())
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { shown.current = Date.now(); input.current?.focus() }, [i])
  const cur = queue[i]
  if (!cur) return null
  const [k, sc] = cur
  const answer = (ok: boolean) => {
    const m = { ...mem }, e = m[id(k, sc)] ?? { s: 0, seen: 0 }
    const now = Date.now(), fast = now - shown.current < FAST
    const claimed = !e.seen && !!loadLevel()?.[sc]  // said to be known and right at once: known
    const s2 = ok ? (fast ? (claimed ? 2 : e.s + 1) : e.s) : 0
    m[id(k, sc)] = { s: s2, seen: e.seen + 1, t: now, iv: !ok ? 0 : s2 >= 2 && fast ? Math.max(1, (e.iv ?? 0) * 2.5) : e.iv ?? 0 }
    setMem(m); saveMem(m)
    speak(k)
    const q = ok ? queue : [...queue.slice(0, i + 3), cur, ...queue.slice(i + 3)]  // a miss comes back three later
    if (ok) setRight(right + 1)
    const next = () => {
      setMiss(false); setTyped('')
      if (i + 1 >= q.length) done({ right: right + (ok ? 1 : 0), asked: q.length, ms: Date.now() - start.current })
      else { setQueue(q); setI(i + 1) }
    }
    if (ok) next()
    else { setMiss(true); setQueue(q); setTimeout(next, 1400) }
  }
  const onType = (v: string) => {
    if (miss) return
    setTyped(v)
    if (reads(v, k)) answer(true)
  }
  return (
    <div className="drill">
      <div className="dbar"><span style={{ width: `${(i / queue.length) * 100}%` }} /></div>
      <div className="dprompt">{show(k, sc)}</div>
      <input ref={input} className={'dinput' + (miss ? ' wrong' : '')} value={miss ? romaji(k, false) : typed} placeholder="type it in romaji"
        autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-label="romaji"
        onChange={e => onType(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !miss) answer(false) }} />
      <p className="dhint">{miss ? 'it comes back in a moment' : 'it moves on as soon as it is right · Enter if you don’t know'}</p>
      <p className="dcount">{i + 1} / {queue.length}</p>
    </div>
  )
}

function Cell({ k, sc, mem }: { k: string; sc: Script; mem: Mem }) {
  if (k === '・') return <td />
  const st = mem[id(k, sc)], cls = !st?.seen ? '' : known(mem, k, sc) ? 'kn' : 'lr'
  return <td className={cls} onClick={() => speak(k)} style={{ cursor: 'pointer' }}><span className="k">{show(k, sc)}</span><span className="r">{romaji(k, false)}</span></td>
}
function Table({ rows, size, sc, mem }: { rows: string[]; size: number; sc: Script; mem: Mem }) {
  return <table className="kana-table"><tbody>{rows.map(r => {
    const cs = size === 1 ? [...r] : r.match(/../g)!
    return <tr key={r}>{cs.map((k, i) => <Cell key={i} k={k} sc={sc} mem={mem} />)}</tr>
  })}</tbody></table>
}

/** The two kana syllabaries with romaji, and short drills: twenty kana a session, typed in romaji. */
export function Kana({ gate, onDone }: { gate?: boolean; onDone?: () => void } = {}) {
  const [mem, setMem] = useState(loadMem)
  const [level, setLevel] = useState(loadLevel)
  const [drill, setDrill] = useState<{ scripts: Script[]; list?: [string, Script][] } | null>(null)
  const [last, setLast] = useState<{ right: number; asked: number; ms: number } | null>(null)
  const total = GROUPS.flat().length
  const count = (sc: Script) => GROUPS.flat().filter(k => known(mem, k, sc)).length
  const due = kanaDue()
  if (drill) return <Drill key={String(drill.scripts) + (drill.list ? 'due' : '')} scripts={drill.scripts} list={drill.list} done={r => { setLast(r); setDrill(null); setMem(loadMem()); if (gate && kanaDone()) onDone?.() }} />
  const go = (scripts: Script[], list?: [string, Script][]) => { setLast(null); setDrill({ scripts, list }) }
  const fresh = !level && !Object.keys(mem).length
  const choose = (l: Level) => { saveLevel(l); setLevel(l); if (gate) onDone?.() }
  return (
    <div className="kana-wrap">
      <div className="drill-start">
        {gate && <h2 className="gate">First, the kana</h2>}
        {gate && <p className="sub">Every character’s Japanese reading is written in kana. The kanji and hanzi start right after this question; until the whole table below is green, a short round of kana comes in between characters, the weaker script first.</p>}
        {fresh ? <>
          <p className="dq">Which kana can you read already?</p>
          <div className="dbtns lv">
            <button className="next" onClick={() => choose({ hira: false, kata: false })}>none yet</button>
            <button className="next" onClick={() => choose({ hira: true, kata: false })}>hiragana</button>
            <button className="next" onClick={() => choose({ hira: true, kata: true })}>hiragana and katakana</button>
          </div>
          <p className="sub">The ones picked are each checked once, a minute or two a script; the rest are learned twenty at a time.</p>
        </> : <>
        {last && <p className="dresult">{last.right} of {last.asked} right in {Math.round(last.ms / 1000)} seconds</p>}
        {due.length > 0 && <button className="next due" onClick={() => go(['hira', 'kata'], due.sort(() => Math.random() - 0.5))}>{Math.min(due.length, SESSION)} kana to review{due.length > SESSION ? ` (of ${due.length})` : ''}</button>}
        <div className="dbtns">
          {(['hira', 'kata'] as Script[]).map(sc => (
            <button key={sc} className="dbtn" onClick={() => go([sc])}>
              <span className="dk">{sc === 'hira' ? 'あ' : 'ア'}</span>
              <span>{sc === 'hira' ? 'hiragana' : 'katakana'}</span>
              <span className="dprog"><span style={{ width: `${(count(sc) / total) * 100}%` }} /></span>
              <span className="dn">{count(sc)} of {total} known</span>
            </button>
          ))}
          <button className="dbtn" onClick={() => go(['hira', 'kata'])}><span className="dk">あア</span><span>both, mixed</span><span className="dn">a session is {SESSION} kana, about a minute</span></button>
        </div>
        <p className="sub">A kana counts as known after two quick right answers in a row (one, for those said to be known already), and comes back for review after a day, then longer each time. Voiced kana open once 90% of the basic ones are known, then the combined ones.</p>
        </>}
      </div>
      {(['hira', 'kata'] as Script[]).map(sc => (
        <div key={sc}>
          <h2>{sc === 'kata' ? 'katakana' : 'hiragana'}</h2>
          <Table rows={ROWS} size={1} sc={sc} mem={mem} />
          <Table rows={VOICED} size={1} sc={sc} mem={mem} />
          <Table rows={YOON} size={2} sc={sc} mem={mem} />
        </div>
      ))}
      <p className="sub" style={{ textAlign: 'center' }}>A small っ doubles the next consonant (きって kitte); ー lengthens a vowel in katakana (コーヒー kōhī).</p>
    </div>
  )
}
