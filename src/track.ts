/** What happens while learning, kept in this browser for later analysis (exported with progress):
 * quiz answers with what was offered, what was picked and how long it took, and light UI events. */
export type Ev = { t: number; e: string; [k: string]: unknown }

const KEY = 'kanly/events'
const MAX = 50_000  // the oldest go first; a few MB at most

let all: Ev[] | null = null
export function events(): Ev[] {
  if (!all) try { all = JSON.parse(localStorage.getItem(KEY) ?? '[]') } catch { all = [] }
  return all!
}

/* The log is one string of up to a few MB, and writing it out takes the longer the more there is in it. An event
must not hold up what caused it (a tooltip waited for the one before it to be logged), so the log is kept in memory
and written a moment later, when the browser is idle, and when the page is left. */
let unsaved: ReturnType<typeof setTimeout> | undefined
const write = () => {
  clearTimeout(unsaved)
  unsaved = undefined
  try { localStorage.setItem(KEY, JSON.stringify(all ?? [])) } catch {}
}
const idle: (f: () => void) => void = typeof requestIdleCallback === 'function' ? f => requestIdleCallback(f, { timeout: 5000 }) : f => f()
const writeSoon = () => { unsaved ??= setTimeout(() => idle(write), 2000) }
if (typeof document !== 'undefined') {
  const now = () => { if (unsaved !== undefined) write() }
  addEventListener('pagehide', now)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') now() })
}

/** Replace the log (an import, a reset): written at once. */
export function setEvents(evs: Ev[]) {
  all = evs.slice(-MAX)
  write()
}

/** Nothing is sent anywhere: the log stays in this browser (Kanly's PostHog analytics are taken out). */
export function startAnalytics() {}

export const track = (e: string, data: Record<string, unknown> = {}) => {
  const log = events()
  log.push({ t: Date.now(), e, ...data })
  if (log.length > MAX) log.splice(0, log.length - MAX)
  writeSoon()
}
