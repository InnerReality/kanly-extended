import { KANJI, hasJp } from './data'
import { HANZI, zRankOf } from './hanzi'
import { lang } from './lang'
import { draw, fitAll, levelOf, mu, pOf, PRIOR, zhEdge } from './levels'
import { answer, meet, S1, type Answer, type Fit, type Store } from './srs'

/** The band a probe is drawn from: kanji of the level picked on the first screen, within this many kanji of
 * difficulty of it. Whether the learner stands there is what the probe tests. */
export const BAND = 200
/** The band widened while the band itself holds nothing to ask — every kanji of it asked lately, or none of it at
 * all. A quarter wider is the most, so the reach into the levels beside the picked one stays a little: a quarter of
 * the band is the overlap accepted, and no more of it. */
export const WIDE = BAND * 1.25

/** The kanji within the band around a centre, and — while that band holds nothing to ask — the wider one. Widening
 * is tried once, at a quarter more; past it the band would reach into another level's kanji by too much. */
function within<T>(centre: number, of: (el: T) => number, pool: T[], free: (el: T) => boolean): T[] {
  for (const w of [BAND, WIDE]) {
    const inside = pool.filter(el => free(el) && Math.abs(of(el) - centre) <= w)
    if (inside.length) return inside
  }
  return []
}
/** A sample may be asked again only once it has decayed by forgetfulness — three times the repetition window a kanji
 * would have (S1 = 3 days from its first review) — so the same kanji is not probed twice running. */
export const DECAY = 3 * S1
/** The gap between probes, in answers: twenty when the surprises are few, five when they are many. Drawn from the seed
 * and the answers so far, so a probe comes between revisions at random intervals, never on a schedule. */
export const EVERY_MIN = 5, EVERY_MAX = 20

/** Whether a kanji has been asked as a sample within the last decay window. */
export const sampled = (s: Store, ch: string, now: number) => now - (s.samples?.[ch] ?? -Infinity) < DECAY

/** The sample recorded: when this kanji was last asked to test the prior. */
export const withSample = (s: Store, ch: string, now: number): Store => ({ ...s, samples: { ...s.samples, [ch]: now } })

/** How much the answers have surprised: how far the estimate stands from the level picked, over the width the level is
 * taken to be. None at the start and once the probes agree with the level; all of it when they have moved it away. */
export const surprise = (s: Store) => { const start = s.start; return start ? Math.min(1, Math.abs((s.mu ?? start.mu) - start.mu) / PRIOR) : 0 }

/** The gap between probes now: five answers when the surprises are many, twenty when they are few, and back out to
 * twenty as the probes settle the level. */
export const gap = (s: Store) => Math.round(EVERY_MAX - (EVERY_MAX - EVERY_MIN) * surprise(s))

/** The answers and samples so far: what the draws are keyed on, so a session's questions stay put while they are
 * answered and a second visit draws another. */
const answers = (s: Store) => s.log.length + Object.keys(s.samples ?? {}).length

/** Whether a probe comes now: one answer in the gap, drawn from the seed and those, so which answer carries it
 * differs between visits while a session's answers stay put. */
export const probeDue = (s: Store) => draw(s.seed ?? 0, answers(s)) < 1 / gap(s)

/** The characters a Chinese probe is drawn from: those around the frontier of Chinese knowledge, within this many
 * characters of the order, not asked lately. Which of the two priors a probe tests is what the learner stands at,
 * and the answer says. None is drawn where Mandarin is not asked about (lang.ts): the question would be asked in the
 * script the learner turned off. The Chinese edge is still fitted from the answers in the other script. */
export function probeZh(s: Store, now: number): string | undefined {
  if (lang() === 'jp') return undefined
  const seed = s.seed ?? 0
  const inside = within(zhEdge(s), zRankOf, Object.keys(HANZI), ch => !sampled(s, ch, now))
  return inside.length ? inside[Math.floor(draw(seed, answers(s), inside.length) * inside.length)] : undefined
}

/** The kanji to test the prior with, and whether it is one already learned: a kanji of the level picked, not asked
 * lately, within the band (widened a quarter while the band holds nothing to ask). Those without a card come first —
 * they are the level's own next items; when none are left, a learned kanji stands in, and then its own memory governs
 * when it comes back, as in the SRS. The two priors are tested alternately: an odd sample tests the Chinese one, an
 * even one the Japanese (zh). */
export function probe(s: Store, now: number): { el: string; learned: boolean; zh: boolean } | undefined {
  const start = s.start
  if (!start) return undefined
  const seed = s.seed ?? 0
  const zh = Object.keys(s.samples ?? {}).length % 2 === 1 ? probeZh(s, now) : undefined
  if (zh) return { el: zh, learned: !!s.cards[zh], zh: true }
  if (lang() === 'zh') return undefined  // Japanese is not asked about, so nothing here tests the Japanese prior
  const inside = within(start.mu, levelOf, Object.keys(KANJI), ch => hasJp(ch) && !sampled(s, ch, now))
  const fresh = inside.filter(ch => !s.cards[ch]), learned = inside.filter(ch => !!s.cards[ch])
  const pool = fresh.length ? fresh : learned
  return pool.length ? { el: pool[Math.floor(draw(seed, answers(s), pool.length) * pool.length)], learned: !fresh.length, zh: false } : undefined
}

/** Whether the estimate still stands at the level picked, so the prior is right and a probe's kanji is the level's own
 * next one to be learned. Once the estimate has moved away, the answer is only a sample: no card, and the kanji comes
 * back as a probe once it has decayed. The stream does not read the samples, so the kanji may still come round as a
 * new item on its own merits; gating it is left as it is for now. */
export const confirms = (s: Store) => { const start = s.start; return !!start && Math.abs((s.mu ?? start.mu) - start.mu) <= PRIOR / 2 }

/** A Chinese probe's answer: appended to the answers as the meaning alone, and both edges fitted to them — the
 * Japanese one weighted by how much the Chinese prior covers the kanji, the Chinese one by how much the Japanese
 * prior does not explain it. No card: the probe tests the prior, it does not teach. */
const tested = (s: Store, ch: string, meaning: boolean): Store => {
  const answers: Answer[] = [...(s.answers ?? []), [ch, meaning ? 1 : 0]]
  return { ...s, ...fitAll(s, answers), answers }
}

/** What a probe's answer becomes, with its sample recorded: a kanji already learned is answered as the SRS answers it;
 * while the estimate still stands at the level picked the kanji is that level's own next one and is learned; once the
 * estimate has moved away the answer is only a sample — no card, and the kanji comes back as a probe after the decay,
 * not into the stream. A Chinese probe (zh) tests the Chinese prior instead: its answer moves the Chinese edge and
 * makes no card. */
export const graded = (s: Store, ch: string, now: number, meaning: boolean, reading: boolean, fit: Fit, zh = false): Store => {
  const next = zh ? tested(s, ch, meaning)
    : s.cards[ch] ? answer(s, ch, meaning, reading, now)
      : confirms(s) ? meet(s, ch, now, meaning, reading, fit, pOf(s, ch))
        : { ...s, ...fit }
  return withSample(next, ch, now)
}