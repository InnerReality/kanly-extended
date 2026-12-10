import { KANJI, hasJp } from './data'
import { draw, levelOf, mu, pOf, PRIOR } from './levels'
import { answer, meet, S1, type Fit, type Store } from './srs'

/** The band a probe is drawn from: kanji of the level picked on the first screen, within this many kanji of
 * difficulty of it. Whether the learner stands there is what the probe tests. */
export const BAND = 200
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

/** The kanji to test the prior with, and whether it is one already learned: a kanji of the level picked, not asked
 * lately. Those without a card come first — they are the level's own next items; when none are left, a learned kanji
 * stands in, and then its own memory governs when it comes back, as in the SRS. */
export function probe(s: Store, now: number): { el: string; learned: boolean } | undefined {
  const start = s.start
  if (!start) return undefined
  const seed = s.seed ?? 0
  const band = Object.keys(KANJI).filter(ch => hasJp(ch) && !sampled(s, ch, now) && Math.abs(levelOf(ch) - start.mu) <= BAND)
  const fresh = band.filter(ch => !s.cards[ch]), learned = band.filter(ch => !!s.cards[ch])
  const pool = fresh.length ? fresh : learned
  return pool.length ? { el: pool[Math.floor(draw(seed, answers(s), pool.length) * pool.length)], learned: !fresh.length } : undefined
}

/** Whether the estimate still stands at the level picked, so the prior is right and a probe's kanji is the level's own
 * next one to be learned. Once the estimate has moved away, the answer is only a sample: no card, and the kanji comes
 * back as a probe after the decay, not into the stream. */
export const confirms = (s: Store) => { const start = s.start; return !!start && Math.abs((s.mu ?? start.mu) - start.mu) <= PRIOR / 2 }

/** What a probe's answer becomes, with its sample recorded: a kanji already learned is answered as the SRS answers it;
 * while the estimate still stands at the level picked the kanji is that level's own next one and is learned; once the
 * estimate has moved away the answer is only a sample — no card, and the kanji comes back as a probe after the decay,
 * not into the stream. */
export const graded = (s: Store, ch: string, now: number, meaning: boolean, reading: boolean, fit: Fit): Store => {
  const next = s.cards[ch] ? answer(s, ch, meaning, reading, now)
    : confirms(s) ? meet(s, ch, now, meaning, reading, fit, pOf(s, ch))
      : { ...s, ...fit }
  return withSample(next, ch, now)
}