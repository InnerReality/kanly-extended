import { useState } from 'react'
import { HANZI, LINES, TATOEBA, hoverSayZh, sayLine, speakZh, type Line } from './hanzi'
import { romaji, type Word } from './data'
import { speak } from './speech'
import { loadRomaji } from './prefs'
import { lang, ofLine } from './lang'
import { showTip, hideTip } from './Card'
import { hovers } from './pointer'
import rawMC from './data/mc.json'

/** Middle Chinese, from the Qieyun tables (tshet-uinh): Baxter's spelling, the position (initial, rhyme, tone) and the Guangyun fanqie. */
type MC = { b: string; d: string; f: string; g: string }
const MCS = rawMC as Record<string, MC[]>

const Mark = ({ text, chars }: { text: string; chars: string[] }) =>
  <>{[...text].map((c, i) => chars.includes(c) ? <b key={i} className="me">{c}</b> : c)}</>

/** Furigana from the line's ruby list, in order: each listed kanji run gets its reading, the rest is plain. */
function Ruby({ text, ruby, chars }: { text: string; ruby?: [string, string][]; chars: string[] }) {
  if (!ruby?.length) return <Mark text={text} chars={chars} />
  const out: React.ReactNode[] = []
  let i = 0, k = 0
  for (const [base, r] of ruby) {
    const at = text.indexOf(base, i)
    if (at < 0) continue
    if (at > i) out.push(<Mark key={k++} text={text.slice(i, at)} chars={chars} />)
    out.push(<ruby key={k++}><Mark text={base} chars={chars} /><rt>{r}</rt></ruby>)
    i = at + base.length
  }
  out.push(<Mark key={k++} text={text.slice(i)} chars={chars} />)
  return <>{out}</>
}

/** One line of a course or of Tatoeba: heard, read, and said — the pinyin of a Chinese one, and of a Japanese one its
 * romaji where the setting allows it (prefs.ts, loadRomaji), the kana alone where it does not. */
function LineRow({ id, chars }: { id: string; chars: string[] }) {
  const l: Line = LINES[id]
  const rom = loadRomaji()
  const [open, setOpen] = useState(false)
  return (
    <li className={'aline ' + l.c}>
      <button className={'play' + (l.tb ? ' tts' : '')} disabled={!l.a && !l.tb} onClick={() => sayLine(l)} aria-label={l.a ? 'play the recording' : 'read it aloud'}>{l.a || l.tb ? '▶' : '·'}</button>
      <div className="abody">
        <div className={'atext ' + l.c} onClick={() => setOpen(!open)}>
          {l.c === 'cn' ? <Mark text={l.trad ?? l.text} chars={chars} /> : <Ruby text={l.text} ruby={l.ruby} chars={chars} />}
        </div>
        {(l.c === 'cn' || rom) && <div className="ard">{l.rd}</div>}
        <div className="aen">{l.en}{!!l.notes?.length && !open && <span className="where" style={{ whiteSpace: "nowrap" }}> {l.notes.length} note{l.notes.length > 1 ? 's' : ''}</span>}</div>
        {open && <div className="amore">
          {l.c === 'cn' && l.trad !== l.text && <div className="ard">simplified: <Mark text={l.text} chars={chars} /></div>}
          {l.notes?.map((n, i) => <p key={i} className="anote">{n}</p>)}
        </div>}
      </div>
    </li>
  )
}

/** The three forms at the head of the card, the same size: traditional, simplified, Japanese. */
export function Trio({ el }: { el: string }) {
  const h = HANZI[el]
  return <div className="trio">
    <span className="tf"><span className="tch zh">{h.t}</span><span className="tl">traditional</span></span>
    <span className="tf"><span className="tch zhs">{h.s}</span><span className="tl">simplified</span></span>
    <span className="tf"><span className="tch">{el}</span><span className="tl">Japanese</span></span>
  </div>
}

/** The Middle Chinese readings, on their own row under the Japanese ones. A tap or a mouse shows the Qieyun position
 * and the fanqie. */
export function MiddleChinese({ el }: { el: string }) {
  const m = MCS[el]
  if (!m) return null
  const tip = (e: React.SyntheticEvent<Element>, x: MC, tap: boolean) => {
    const box = e.currentTarget.getBoundingClientRect()
    showTip({ c: x.b, reading: `Middle Chinese · ${x.d} · ${x.f}`, sense: x.g || undefined, word: true, at: e.currentTarget, x: box.left + box.width / 2, y: box.top, below: box.bottom, tap })
  }
  return <>{m.map(x => <button key={x.b} className="rd mc" onClick={e => tip(e, x, true)}
    onPointerEnter={e => { if (e.pointerType === 'mouse') tip(e, x, false) }} onPointerLeave={e => { if (e.pointerType === 'mouse') hideTip() }}>
    <span className="kana">{x.b}<span className="romaji">{x.f}</span></span></button>)}</>
}

/** The Mandarin readings, first in the row of readings: each of them, the first labelled "Mandarin" — four boxes
 * each labelled the same overlapped one another, so the rest stand as pinyin only, each saying which reading it is
 * under its tooltip. 行 háng, héng, xíng: the reading a word of the learner's uses is among them, not hidden in a
 * title. A mouse resting on one says the character, as a Japanese reading does. */
export function Mandarin({ el }: { el: string }) {
  const h = HANZI[el]
  if (!h?.py.length) return null
  const [p, ...rest] = h.py
  const say = () => speakZh(h.t)
  const hover = { onPointerEnter: (e: React.PointerEvent) => { if (hovers(e)) hoverSayZh(h.t) }, onPointerLeave: (e: React.PointerEvent) => { if (hovers(e)) hoverSayZh(null) } }
  return <>
    <button className="rd mand" onClick={say} title={rest.length ? 'also ' + rest.join(', ') : undefined} {...hover}>
      <span className="kana">{p}<span className="romaji">Mandarin</span></span></button>
    {rest.map(r => <button key={r} className="rd mand alt" onClick={say} title={'Mandarin · ' + r} {...hover}>
      <span className="kana">{r}</span></button>)}
  </>
}

/** Words with this character, Chinese and Japanese side by side as equals: a pair when the two languages share the word, else one side. */
export function WordPairs({ el, jp, limit, more, toggle }: { el: string; jp: Word[]; limit: number; more: number; toggle: () => void }) {
  const h = HANZI[el]
  const [moreZh, setMoreZh] = useState(false)
  const chars = h ? [...new Set([el, h.t, h.s])] : [el]
  // the same traditional form can stand twice in the words (地方 for 方, 分子 for 分), each with another reading or
  // gloss; one row each, the first kept, since a row is keyed by the word and two of one key are a warning in React
  const all = h ? h.zw.filter((w, i, a) => a.findIndex(x => x.t === w.t) === i) : []
  const zw = moreZh ? all : all.slice(0, 5)
  const Zh = ({ w }: { w: NonNullable<typeof h>['zw'][number] }) => <button className="pw zh" onClick={() => speakZh(w.t)} title={w.s !== w.t ? 'simplified ' + w.s : undefined}>
    <ruby><Mark text={w.t} chars={chars} /><rt>{w.p}</rt></ruby></button>
  // a Japanese word's reading in romaji stands in its title where the setting allows it (prefs.ts, loadRomaji)
  const rom = loadRomaji()
  const Jp = ({ w, r }: { w: string; r: string }) => <button className="pw" onClick={() => speak(r)} title={rom ? romaji(r) : undefined}>
    <ruby><Mark text={w} chars={chars} /><rt>{r}</rt></ruby></button>
  const none = <span className="pnone" />
  const rows: React.ReactNode[] = []
  for (const w of zw) {
    const same = w.jp ? similar(w.g, w.jg!) : false
    rows.push(<li key={'z' + w.t}>
      <Zh w={w} />
      {w.jp ? <Jp w={w.jp} r={w.jr!} /> : none}
      <span className="wg">{!w.jp ? w.g : same ? <>{w.g} <span className="tag same">same</span></>
        : <>{w.g} <span className="tag diff">Japanese: {w.jg}</span></>}</span>
    </li>)
  }
  const shownJp = new Set(zw.map(w => w.jp))
  // a Japanese word Chinese also writes: its Chinese side from the words further down the list, or from the dictionary
  const twin = new Map<string, { t: string; s: string; p: string; g: string }>()
  for (const z of h?.zw ?? []) if (z.jp && !shownJp.has(z.jp)) twin.set(z.jp, z)
  for (const [w, z] of Object.entries(h?.jz ?? {})) if (!twin.has(w)) twin.set(w, z)
  for (const w of jp.filter(w => !shownJp.has(w.w)).slice(0, limit)) {
    const z = twin.get(w.w)
    const same = z ? similar(z.g, w.g) : false
    rows.push(<li key={'j' + w.w + w.r}>
      {z ? <Zh w={z as never} /> : none}
      <Jp w={w.w} r={w.r} />
      <span className="wg">{w.g}{w.lit && <i className="lit"> {w.lit}</i>}{z && (same ? <span className="tag same">same</span> : <span className="tag diff">Chinese: {z.g}</span>)}</span>
    </li>)
  }
  return <>
    <ul className="pairs"><li className="phead"><span>Chinese</span><span>Japanese</span><span /></li>{rows}</ul>
    <div className="pmore">
      {h && h.zw.length > 5 && <button className="more-words" onClick={() => setMoreZh(!moreZh)}>{moreZh ? 'fewer Chinese words' : `${h.zw.length - 5} more Chinese words`}</button>}
      {more !== 0 && <button className="more-words" onClick={toggle}>{more > 0 ? `${more} more Japanese words` : 'fewer Japanese words'}</button>}
    </div>
  </>
}
/** Japanese words already shown beside their Chinese twin. */
export const twins = (el: string) => new Set((HANZI[el]?.zw ?? []).map(w => w.jp).filter(Boolean) as string[])

/** The Assimil lines with this character, from both courses — or from the one asked about alone, Japanese only showing
 * its Japanese lines and Chinese only its Chinese ones (lang.ts, ofLine). */
export function AssimilLines({ el }: { el: string }) {
  const h = HANZI[el]
  const [more, setMore] = useState(false)
  const l = lang()
  const all = [...(h?.as ?? []), ...(TATOEBA[el] ?? [])].filter(i => ofLine(l, LINES[i].c))
  if (!all.length) return null
  const chars = [...new Set([el, h.t, h.s])]
  const cn = all.filter(i => LINES[i].c === 'cn'), jp = all.filter(i => LINES[i].c === 'jp')
  const first = [...cn.slice(0, 2), ...jp.slice(0, 2)]
  const rest = all.filter(i => !first.includes(i))
  // the count of what is offered: both courses when both are asked, and the one alone when only one is (lang.ts)
  const count = l === 'both' ? `${cn.length} Chinese · ${jp.length} Japanese` : cn.length ? `${cn.length} Chinese` : `${jp.length} Japanese`
  return <section className="assimil">
    <h3 className="sec obvious">sentences <span className="acount">{count}</span></h3>
    <ul className="alines">{(more ? [...first, ...rest] : first).map(id => <LineRow key={id} id={id} chars={chars} />)}</ul>
    {rest.length > 0 && <button className="more-words" onClick={() => setMore(!more)}>{more ? 'fewer sentences' : `${rest.length} more sentences`}</button>}
  </section>
}

/** Do two glosses share a content word? Then the word means much the same in both languages. */
function similar(a: string, b: string): boolean {
  const ws = (s: string) => new Set(s.toLowerCase().replace(/\(.*?\)|CL:.*|\[.*?\]/g, '').split(/[^a-z]+/).filter(w => w.length > 2 && !STOP.has(w)))
  const x = ws(a), y = ws(b)
  return [...x].some(w => y.has(w) || [...y].some(v => v.startsWith(w.slice(0, 5)) && w.length >= 5))
}
const STOP = new Set(['the', 'and', 'for', 'one', 'with', 'from', 'that', 'this', 'thing', 'person', 'something', 'someone', 'also', 'used', 'abbr', 'etc', 'sth', 'sb'])
