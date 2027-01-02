/** Progress that moves between devices: a .kanly file, imports that merge or replace, and the history of moves.
 * Everything stays in this browser and in the files themselves: nothing is sent anywhere. */
import { empty, save, type Card, type Store } from './srs'
import { read } from './past'
import { events, setEvents, type Ev } from './track'
import { notes, setNotes } from './notes'

export const FORMAT = 'assimil-kanly-progress'
export const VERSION = 1
export const EXT = '.kanly'

/** What else a progress file carries from this browser's storage: the kana drill and its level, then the settings
 * (prefs.ts, lang.ts) — the kana readings above words, the drawing speed, the colours, reading aloud, the kana
 * practice, the romaji, the Chinese script, and the language asked about. They travel with the file, so a reinstall
 * on a new device comes back as it was set here. (The question's direction is not a setting — it is drawn per kanji,
 * Quiz.tsx — so nothing of it is stored to carry. The one kanji held out of the stream after a reversed question
 * (srs.ts, revHold) is part of the store itself and travels with the file.) */
const KANA_KEYS = ['kanly/kana-drill', 'kanly/kana-level']
const PREF_KEYS = ['kanly/kana', 'kanly/pace', 'kanly/theme', 'kanly/autoSpeak', 'kanly/kana-practice', 'kanly/romaji', 'kanly/script', 'kanly/lang']
const LOCAL = [...KANA_KEYS, ...PREF_KEYS]

type KanaMem = Record<string, { s: number; seen: number; t?: number; iv?: number }>
export type Counts = { cards: number; reviews: number; kana: number; notes: number }
/** A .kanly file: JSON with a header that says what it is, when and where it was made, and what it holds. */
export type Pack = { format: typeof FORMAT; version: number; made: string; device: string; counts: Counts; store: Store; events: Ev[]; notes: Record<string, string>; local: Record<string, string> }
/** One move of progress: an export, or an import (merged in, or in place of what was here), and whether it was undone. */
export type Move = { t: number; kind: 'export' | 'import'; how?: 'merge' | 'replace'; device: string; from?: string; made?: string; counts: Counts; name?: string; undone?: boolean }

const MOVES = 'kanly/moves'
const BACKUP = 'kanly/before-import'

/** This device in words, from the browser's own description: "Chrome on Mac", "Safari on iPhone". */
export function deviceName(ua = navigator.userAgent): string {
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'Mac'
    : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'a device'
  const br = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) || /CriOS/.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'a browser'
  return `${br} on ${os}`
}

const kanaOf = (local: Record<string, string>): KanaMem => { try { return JSON.parse(local['kanly/kana-drill'] ?? '{}') } catch { return {} } }
const localNow = () => Object.fromEntries(LOCAL.map(k => [k, localStorage.getItem(k)]).filter(([, v]) => v !== null)) as Record<string, string>
const countsOf = (store: Store, nts: Record<string, string>, local: Record<string, string>): Counts =>
  ({ cards: Object.keys(store.cards).length, reviews: store.log.length, kana: Object.keys(kanaOf(local)).length, notes: Object.keys(nts).length })
export const countsHere = (store: Store) => countsOf(store, notes(), localNow())

/** The progress here as a .kanly file's text, and its name. */
export function pack(store: Store): { text: string; name: string; counts: Counts } {
  const local = localNow(), nts = notes()
  const p: Pack = { format: FORMAT, version: VERSION, made: new Date().toISOString(), device: deviceName(), counts: countsOf(store, nts, local), store, events: events(), notes: nts, local }
  return { text: JSON.stringify(p), name: `progress-${p.made.slice(0, 10)}${EXT}`, counts: p.counts }
}

/** A file's text as a pack: a .kanly file, or the plain export of Kanly and of earlier versions of this app. */
export function unpack(text: string): Pack | null {
  let j: any
  try { j = JSON.parse(text) } catch { return null }
  if (j?.format === FORMAT && j.store?.cards && j.store?.log) {
    if (j.version > VERSION) return null
    return { ...j, events: j.events ?? [], notes: j.notes ?? {}, local: j.local ?? {} }
  }
  if (j?.cards && j?.log) {  // Kanly's own export: the store with its events and notes beside it
    const { events: evs = [], notes: nts = {}, local = {}, ...store } = j
    return { format: FORMAT, version: 0, made: '', device: 'an earlier export', counts: countsOf(store, nts, local), store, events: evs, notes: nts, local }
  }
  return null
}

/** When a card was last asked or last changed. */
const touched = (c: Card) => Math.max(c.m?.t ?? 0, c.r?.t ?? 0, c.z?.t ?? 0, ...(c.h ?? []).map(a => a[0]))
const lastActive = (s: Store) => Math.max(0, ...s.log.map(l => l.t), ...Object.values(s.cards).map(touched))

/** Two progresses as one: each card as it was last asked, every review and answer once, the level and settings of the
 * side used last. Used on two devices in turn, nothing is lost. */
export function mergeStores(here: Store, there: Store): Store {
  const newer = lastActive(there) > lastActive(here) ? there : here
  const cards: Record<string, Card> = { ...here.cards }
  for (const [id, c] of Object.entries(there.cards)) if (!cards[id] || touched(c) > touched(cards[id])) cards[id] = c
  const seen = new Set<string>(), log = []
  for (const l of [...here.log, ...there.log].sort((a, b) => a.t - b.t)) { const k = l.t + '|' + l.id; if (!seen.has(k)) { seen.add(k); log.push(l) } }
  const answers = (there.answers?.length ?? 0) > (here.answers?.length ?? 0) ? there.answers : here.answers
  return { ...newer, cards, log, ...(answers && { answers }), v: 2 }
}
function mergeEvents(a: Ev[], b: Ev[]): Ev[] {
  const seen = new Set<string>(), out: Ev[] = []
  for (const e of [...a, ...b].sort((x, y) => x.t - y.t)) { const k = JSON.stringify(e); if (!seen.has(k)) { seen.add(k); out.push(e) } }
  return out
}
function mergeKana(a: KanaMem, b: KanaMem): KanaMem {
  const out = { ...a }
  for (const [k, m] of Object.entries(b)) if (!out[k] || (m.t ?? 0) > (out[k].t ?? 0)) out[k] = m
  return out
}

export const moves = (): Move[] => { try { return JSON.parse(localStorage.getItem(MOVES) ?? '[]') } catch { return [] } }
const saveMoves = (m: Move[]) => { try { localStorage.setItem(MOVES, JSON.stringify(m.slice(-200))) } catch {} }
export function noteExport(counts: Counts, name: string) { saveMoves([...moves(), { t: Date.now(), kind: 'export', device: deviceName(), counts, name }]) }

/** Bring a pack in, merged with what is here or in its place. What was here is kept first, so the import can be undone.
 * The page is to be reloaded after. */
export function bringIn(p: Pack, here: Store, how: 'merge' | 'replace', name?: string) {
  const before = { t: Date.now(), store: here, events: events(), notes: notes(), local: localNow() }
  try { localStorage.setItem(BACKUP, JSON.stringify(before)) } catch {
    try { localStorage.setItem(BACKUP, JSON.stringify({ ...before, events: null })) } catch {}  // no room for the answers: they stay as they are
  }
  const store = read(p.store, p.events)
  if (how === 'replace') {
    save(store); setEvents(p.events); setNotes(p.notes)
    for (const k of LOCAL) if (typeof p.local[k] === 'string') localStorage.setItem(k, p.local[k])
  } else {
    save(mergeStores(here, store)); setEvents(mergeEvents(events(), p.events)); setNotes({ ...notes(), ...p.notes })
    const kana = mergeKana(kanaOf(localNow()), kanaOf(p.local))
    if (Object.keys(kana).length) localStorage.setItem('kanly/kana-drill', JSON.stringify(kana))
    if (p.local['kanly/kana-level'] && !localStorage.getItem('kanly/kana-level')) localStorage.setItem('kanly/kana-level', p.local['kanly/kana-level'])
    // preferences stay this device's own when merging
  }
  saveMoves([...moves(), { t: Date.now(), kind: 'import', how, device: deviceName(), from: p.device, made: p.made, counts: p.counts, name }])
}

/** Is there an import to undo: the last one, not undone yet, with what was here before it kept? */
export function canUndo(): Move | null {
  const last = [...moves()].reverse().find(m => m.kind === 'import')
  return last && !last.undone && localStorage.getItem(BACKUP) ? last : null
}
/** Put back what was here before the last import. The page is to be reloaded after. */
export function undoImport() {
  const b = JSON.parse(localStorage.getItem(BACKUP) ?? 'null')
  if (!b) return
  save(b.store ?? empty())
  if (b.events) setEvents(b.events)
  setNotes(b.notes ?? {})
  for (const k of LOCAL) { if (typeof b.local?.[k] === 'string') localStorage.setItem(k, b.local[k]); else localStorage.removeItem(k) }
  localStorage.removeItem(BACKUP)
  const ms = moves(), i = ms.map(m => m.kind).lastIndexOf('import')
  if (i >= 0) ms[i] = { ...ms[i], undone: true }
  saveMoves(ms)
}
