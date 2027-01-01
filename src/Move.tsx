import { Capacitor } from '@capacitor/core'
import { useRef, useState } from 'react'
import type { Store } from './srs'
import { bringIn, canUndo, moves, noteExport, pack, undoImport, unpack, type Counts, type Pack } from './portable'

const n = (x: number) => x.toLocaleString('en')
const said = (c: Counts) => `${n(c.cards)} kanji and parts, ${n(c.reviews)} reviews, ${n(c.kana)} kana, ${n(c.notes)} notes`
const when = (t: number | string) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** Where the progress was saved: the file's own address on the installed app, or the browser's download folder. Empty
 * when nothing could be written, so the text below is what to keep. */
type Saved = { name: string; where: string }

/** Save the progress as a .kanly file named with the day it was made, and give the same progress as text.
 * On the installed app it is written to the public Documents folder, which outlives an uninstall (the app's own storage
 * is deleted with it); a browser downloads it. If neither works, the text is what to keep (task 20: a reinstall lost
 * the data because the file's place was never said). */
async function save(store: Store): Promise<{ text: string; saved: Saved | null }> {
  const { text, name, counts } = pack(store)
  let where = ''
  if (Capacitor.isNativePlatform()) {
    try {
      const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem')
      // the encoding must be said: without it the plugin writes the text as base64 and the file comes out
      // damaged (an import of such a file said "not a progress file")
      const uri = (await Filesystem.writeFile({ path: name, data: text, directory: Directory.Documents, encoding: Encoding.UTF8 })).uri
      // read it back whole before calling it saved; a damaged file is removed and the download below takes its place
      const back = await Filesystem.readFile({ path: name, directory: Directory.Documents, encoding: Encoding.UTF8 })
      if (typeof back.data === 'string' && back.data === text) where = uri
      else { try { await Filesystem.deleteFile({ path: name, directory: Directory.Documents }) } catch { /* leave the damaged file */ } }
    } catch { where = '' }
  }
  if (!where) {
    try {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/octet-stream' }))
      a.download = name
      a.click()
      where = 'downloaded'
    } catch { where = '' }
  }
  noteExport(counts, name)
  return { text, saved: where ? { name, where } : null }
}

/** Moving the progress between devices, a tab of its own (task 31): export here as a .kanly file — to the Documents
 * folder on the installed app, to the download folder in a browser — with the same progress as text to copy or keep
 * somewhere of its own; import a file or pasted text, merged in or in place of what is here, and every move made in
 * this browser, the last import with an undo. What is here is said on the progress tab. */
export function Move({ store }: { store: Store }) {
  const [text, setText] = useState<string | null>(null)
  const [saved, setSaved] = useState<Saved | null>(null)
  const [copied, setCopied] = useState(false)
  const [hand, setHand] = useState(false)          // the clipboard was refused, so the text is selected to copy by hand
  const box = useRef<HTMLTextAreaElement | null>(null)
  const [paste, setPaste] = useState(false)
  const [found, setFound] = useState<{ p: Pack; name?: string } | null>(null)
  const [bad, setBad] = useState('')
  const [, redraw] = useState(0)
  const look = (t: string, name?: string) => {
    const p = unpack(t)
    if (p) { setFound({ p, name }); setBad(''); setPaste(false) }
    else setBad(/\.kanly$/i.test(name ?? '')
      ? 'That is not a progress file: the file looks damaged, so export it again from the device that made it.'
      : 'That is not a progress file.')
  }
  const take = (how: 'merge' | 'replace') => { if (found) { bringIn(found.p, store, how, found.name); location.reload() } }
  /** Put the text on the clipboard. A browser may refuse it, or leave the request unanswered (an app WebView does the
   * latter), so after three seconds it counts as refused and the text is selected to copy by hand. */
  const copy = async () => {
    if (!text) return
    const asked = navigator.clipboard ? navigator.clipboard.writeText(text).then(() => true, () => false) : Promise.resolve(false)
    const got = await Promise.race([asked, new Promise(resolve => setTimeout(() => resolve(false), 3000))])
    if (got) { setCopied(true); setHand(false) }
    else { setCopied(false); setHand(true); box.current?.focus(); box.current?.select() }
  }
  const undo = canUndo()
  const list = [...moves()].reverse()
  return (
    <div className="progress-page">
      <h2>Export, import and history</h2>
      <p className="here">The progress on this device is kept here only; a file or the text moves it to another device.</p>
      {/* where files are read and written, said up front (asked for after an import failed on the phone) */}
      <p className="said">Exports are written to the {Capacitor.isNativePlatform() ? "device's Documents folder" : 'browser\u2019s download folder'}{` as progress-<day>.kanly; imports read any file you pick, wherever it is. The file carries the progress and the settings of this device, so a reinstall comes back as it was set here.`}</p>
      <div className="acts">
        <button onClick={async () => { const r = await save(store); setText(r.text); setSaved(r.saved); setCopied(false); setPaste(false); redraw(x => x + 1) }}>export</button>
        {/* no accept filter: .kanly has no registered MIME type, so Capacitor drops it and the Android picker is
           left showing only .json — the exported file cannot be selected. The import checks the content itself,
           so every file is offered. The input is out of sight but present, so its label opens the chooser. */}
        <label>import<input type="file" className="file-in" onChange={e => { const f = e.target.files?.[0]; f?.text().then(t => look(t, f.name)); e.target.value = '' }} /></label>
        <button onClick={() => { setPaste(!paste); setText(null); setSaved(null) }}>paste</button>
      </div>
      {text !== null && <div className="box">
        <p className="said">{saved
          ? <>{saved.where.startsWith('content://') || saved.where.startsWith('file://')
            ? <>Saved as <b>{saved.name}</b> at {saved.where} — outside the app, so uninstalling it leaves the file behind.</>
            : <>Saved as <b>{saved.name}</b>, in the folder the browser downloads to. Uninstalling the app deletes what it stores; this file or the text below is what brings the progress back.</>}</>
          : <>Nothing could be written to a file: the text below is what to keep, and uninstalling the app deletes what the app stores.</>}
          {' '}The same progress as text, to copy into "paste" on the other device or to keep somewhere of its own:</p>
        <div className="acts"><button className="lk" onClick={copy}>{copied ? 'copied' : 'copy'}</button>
          {hand && <span className="said">The clipboard was refused here: the text below is selected, so copy it by hand.</span>}</div>
        <textarea ref={box} className="moved" readOnly value={text} onFocus={e => e.currentTarget.select()} rows={4} /></div>}
      {paste && <div className="box"><p className="said">Paste the text exported on the other device:</p>
        <textarea className="moved" rows={4} onChange={e => { const v = e.currentTarget.value.trim(); if (v.endsWith('}')) look(v) }} /></div>}
      {bad && <p className="said bad">{bad}</p>}
      {found && <div className="box found">
        <p><b>{found.name ?? 'Pasted progress'}</b></p>
        <p className="said">{found.p.made ? `Made on ${found.p.device}, ${when(found.p.made)}` : 'An export from an earlier version'}: {said(found.p.counts)}.</p>
        <p className="said">Merge keeps everything from both: each kanji as it was last asked, every review once, this device's own settings. Replace puts the file's progress and its settings in place of what is here. Either can be undone below.</p>
        <div className="acts">
          <button onClick={() => take('merge')}>merge into this</button>
          <button className="bad" onClick={() => take('replace')}>replace this</button>
          <button onClick={() => setFound(null)}>cancel</button>
        </div>
      </div>}
      <h3 className="sec">History</h3>
      {!list.length && <p className="said">No exports or imports here yet.</p>}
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