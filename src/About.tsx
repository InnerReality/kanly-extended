import { useMemo } from 'react'
import { COMP, D, KANJI, gloss, kata } from './data'
import { KanjiTip, mainReadings } from './Card'

type Open = (el: string) => void

/** The lead's example: a kanji, then its two parts. */
const EXAMPLE = ['照', '昭', '灬']
const N = Object.keys(KANJI).length

/** How many of the common parts and common readings are listed. */
const TOP = 10

const Kanji = ({ s, open }: { s: string[]; open: Open }) =>
  <>{s.map(c => <button key={c} className="kbtn" onClick={() => open(c)}><KanjiTip c={c} reading={mainReadings(c)} /></button>)}</>

/** How Kanly works, said plainly for the person using it, in three groups (no labels, only space between them), each
 * set side by side where there is room: new characters, old characters, and kanji in numbers (the common parts and
 * the common readings). The lists come last, so that they do not split the text. What you can read and your level are
 * on the progress tab, with their charts (task 31). No pitch, and nothing the README is for. */
export function About({ open }: { open: Open }) {
  // the parts whose kanji write the most text, and the parts that most often give a kanji its on-reading
  const parts = useMemo(() => Object.entries(COMP)
    .map(([el, c]) => ({ el, n: c.usedIn.length, share: c.usedIn.reduce((a, k) => a + KANJI[k].freq, 0) }))
    .sort((a, b) => b.share - a.share).slice(0, TOP), [])
  const fams = useMemo(() => [...D.families].sort((a, b) => b.hits.length - a.hits.length || a.misses.length - b.misses.length).slice(0, TOP), [])
  const hits = D.families.reduce((a, f) => a + f.hits.length, 0)
  const members = D.families.reduce((a, f) => a + f.hits.length + f.misses.length, 0)
  return (
    <div className="about">
      {/* the example names each thing as its card does: 照 illuminate = 昭 shining + 灬 fire */}
      <p className="lead">Kanly teaches the jōyō kanji together with the characters of HSK 3.0 and the TBCL list, {N.toLocaleString('en')} of them,
        each shown as its parts: {EXAMPLE.map((el, i) =>
        <span key={el}>{i > 0 && (i === 1 ? ' = ' : ' + ')}<span className="term"><span className="jp">{el}</span> {gloss(el)}</span></span>)}.</p>

      <div className="cols">
        <section>
          <h2>New characters</h2>
          <p>Come most written first, each after its parts; those you surely know are skipped.
            Each is a quiz first — the meaning, then the reading in the language asked about, kana or pinyin; what you
            get right counts as known, then you get its card.</p>
        </section>
        <section>
          <h2>Old characters</h2>
          <p>Come back when you are likely to be forgetting their meaning or their reading, each remembered on its own,
            not on fixed dates; after a day, as a word whose reading and meaning you type, or as a sentence to read.</p>
        </section>
      </div>

      <div className="cols">
        <section>
          <h2>Common parts</h2>
          <p>Share of the kanji in text written with each part, and how many kanji it is in.</p>
          <div className="bars">
            {parts.map(({ el, n, share }) => (
              <button key={el} className="brow" onClick={() => open(el)}>
                <span className="bch">{el}</span>
                <span className="bname">{gloss(el)}</span>
                <span className="btrack"><span className="bfill" style={{ width: `${share / parts[0].share * 100}%` }} /></span>
                <span className="bval">{(share * 100).toFixed(1)}%</span>
                <span className="bn">{n}</span>
              </button>
            ))}
          </div>
        </section>
        <section>
          <h2>Common readings</h2>
          <p>Parts that give a kanji its reading; it holds for {Math.round(100 * hits / members)}%, the exceptions are struck through.</p>
          <table className="tbl">
            <tbody>{fams.map(f => (
              <tr key={f.phonetic}>
                <td><span className="jp"><Kanji s={[f.phonetic]} open={open} /></span></td>
                <td>{kata(f.reading)}</td>
                <td className="jp"><Kanji s={f.hits} open={open} />{f.misses.length > 0 && <span className="miss"> <Kanji s={f.misses} open={open} /></span>}</td>
              </tr>
            ))}</tbody>
          </table>
        </section>
      </div>

      <p className="by">What you have learned is kept in this browser only: the progress tab says what is there, and the
        data tab moves it to another device. Based on <a href="https://github.com/stared/kanly" target="_blank" rel="noreferrer">Kanly</a> by
        Piotr Migdał; this extension adds the Chinese characters, the sentences and the Middle Chinese readings.
        <a href="https://github.com/InnerReality/kanly-extended" target="_blank" rel="noreferrer">This source</a> on GitHub.
        Sentences beyond the courses are from <a href="https://tatoeba.org" target="_blank" rel="noreferrer">Tatoeba</a> (CC BY 2.0 FR).</p>
    </div>
  )
}