import { useState } from 'react'
import type { Store } from './srs'
import { EXT, bringIn, canUndo, countsHere, deviceName, moves, noteExport, pack, undoImport, unpack, type Counts, type Pack } from './portable'

const n = (x: number) => x.toLocaleString('en')
const said = (c: Counts) => `${n(c.cards)} kanji and parts, ${n(c.reviews)} reviews, ${n(c.kana)} kana, ${n(c.notes)} notes`
const when = (t: number | string) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** Save the progress here as a .kanly file, and show it as text for where a download is not allowed. */
export function exportProgress(store: Store): string {
  const { text, name, counts } = pack(store)
  try {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/octet-stream' }))
    a.download = name
    a.click()
  } catch {}
  noteExport(counts, name)
  return text
}

/** Moving progress: the progress here, export, import (a .kanly file, Kanly's own export, or pasted text) merged in or in
 * place of what is here, and every move made in this browser, the last import with an undo. */
export function Progress({ store }: { store: Store }) {
  const [text, setText] = useState<string | null>(null)
  const [paste, setPaste] = useState(false)
  const [found, setFound] = useState<{ p: Pack; name?: string } | null>(null)
  const [bad, setBad] = useState('')
  const [, redraw] = useState(0)
  const look = (t: string, name?: string) => { const p = unpack(t); if (p) { setFound({ p, name }); setBad(''); setPaste(false) } else setBad('That is not a progress file.') }
  const take = (how: 'merge' | 'replace') => { if (found) { bringIn(found.p, store, how, found.name); location.reload() } }
  const undo = canUndo()
  const list = [...moves()].reverse()
  return (
    <div className="progress-page">
      <h2>Progress</h2>
      <p className="here">On this device ({deviceName()}): {said(countsHere(store))}. It is kept in this browser only.</p>
      <div className="acts">
        <button onClick={() => { setText(exportProgress(store)); setPaste(false); redraw(x => x + 1) }}>export</button>
        <label>import<input type="file" accept={EXT + ',.json,application/json'} hidden onChange={e => { const f = e.target.files?.[0]; f?.text().then(t => look(t, f.name)); e.target.value = '' }} /></label>
        <button onClick={() => { setPaste(!paste); setText(null) }}>paste</button>
      </div>
      {text !== null && <div className="box"><p className="said">Saved as a {EXT} file where the browser allows. The same progress as text, to copy into "paste" on the other device:</p>
        <textarea className="moved" readOnly value={text} onFocus={e => e.currentTarget.select()} rows={4} /></div>}
      {paste && <div className="box"><p className="said">Paste the text exported on the other device:</p>
        <textarea className="moved" rows={4} onChange={e => { const v = e.currentTarget.value.trim(); if (v.endsWith('}')) look(v) }} /></div>}
      {bad && <p className="said bad">{bad}</p>}
      {found && <div className="box found">
        <p><b>{found.name ?? 'Pasted progress'}</b></p>
        <p className="said">{found.p.made ? `Made on ${found.p.device}, ${when(found.p.made)}` : 'An export from an earlier version'}: {said(found.p.counts)}.</p>
        <p className="said">Merge keeps everything from both: each kanji as it was last asked, every review once, this device's own settings. Replace puts the file's progress in place of what is here. Either can be undone below.</p>
        <div className="acts">
          <button onClick={() => take('merge')}>merge into this</button>
          <button className="bad" onClick={() => take('replace')}>replace this</button>
          <button onClick={() => setFound(null)}>cancel</button>
        </div>
      </div>}
      <h3 className="sec">History</h3>
      {!list.length && <p className="said">No exports or imports in this browser yet.</p>}
      <ul className="moves">
        {list.map(m => <li key={m.t} className={m.undone ? 'undone' : ''}>
          <span className="t">{when(m.t)}</span>
          <span className="what">{m.kind === 'export'
            ? <>Exported {m.name ? <i>{m.name}</i> : 'a file'} from {m.device}</>
            : <>Imported {m.name ? <i>{m.name}</i> : 'pasted progress'}{m.made ? `, made on ${m.from}, ${when(m.made)}` : ''}, {m.how === 'merge' ? 'merged in' : 'in place of what was here'}{m.undone ? ' (undone)' : ''}</>}
            <span className="said"> {said(m.counts)}</span></span>
          {undo?.t === m.t && <button className="undo" onClick={() => { undoImport(); location.reload() }}>undo</button>}
        </li>)}
      </ul>
    </div>
  )
}
