import { describe, expect, it } from 'vitest'
import { KANJI, hasJp } from './data'
import { LEVELS, levelOf, mu, startAt, update, zhEdge } from './levels'
import { zRankOf } from './hanzi'
import { BAND, DECAY, EVERY_MAX, EVERY_MIN, WIDE, confirms, gap, graded, probe, probeDue, probeZh, sampled, surprise, withSample } from './probe'
import { empty } from './srs'

const n5 = LEVELS.find(l => l.label.startsWith('JLPT N5'))!
const at = (mu0: number) => startAt(empty(), { mu: mu0, T: 200 })

describe('the probe', () => {
  it('is a kanji of the level picked, one without a card first and a learned one only when none are left', () => {
    const s = at(n5.mu), p = probe(s, 1)!
    expect(Math.abs(levelOf(p.el) - s.start!.mu)).toBeLessThanOrEqual(BAND)
    expect(p.learned).toBe(false)
    expect(s.cards[p.el]).toBeUndefined()                       // not in the revision stream
    const band = Object.keys(KANJI).filter(ch => hasJp(ch) && Math.abs(levelOf(ch) - s.start!.mu) <= BAND)
    const all = { ...s, cards: Object.fromEntries(band.map(ch => [ch, { id: ch, m: { s: 3, t: 0 }, reps: 0, lapses: 0 }])) }
    const q = probe(all, 1)!
    expect(q.learned).toBe(true)
    expect(all.cards[q.el]).toBeDefined()
  })
  it('the band is widened a quarter while it holds nothing to ask, and no further', () => {
    const s = at(n5.mu)
    // every kanji of the band asked lately: the band itself holds nothing, so the wider one is tried
    const held = Object.keys(KANJI).filter(ch => Math.abs(levelOf(ch) - s.start!.mu) <= BAND)
      .reduce((st, ch) => withSample(st, ch, 1), s)
    const p = probe(held, 1)
    if (p) expect(Math.abs(levelOf(p.el) - s.start!.mu)).toBeLessThanOrEqual(WIDE)
    // and a level whose neighbourhood is empty at both widths is left without a probe, rather than reached into
    const far = at(5000)
    expect(probe(far, 1)).toBeUndefined()
  })
  it('the same kanji is not asked again until the sample has decayed', () => {
    const { el } = probe(at(n5.mu), 1)!, held = withSample(at(n5.mu), el, 1)
    expect(sampled(held, el, 1 + DECAY - 1)).toBe(true)
    expect(sampled(held, el, 1 + DECAY)).toBe(false)
    for (let i = 0; i < 12; i++) expect(probe(held, 1)?.el).not.toBe(el)
  })
  it('the level stands only while the probes agree with it, and stops standing as they fail: an iterative test', () => {
    let s = at(n5.mu)
    expect(confirms(s)).toBe(true)                              // the estimate is the level picked, to begin with
    for (let i = 0; i < 6; i++) {
      const { el } = probe(s, 1 + i * DECAY)!, t = 1 + i * DECAY
      s = { ...withSample(s, el, t), ...update(s, el, false, false) }
    }
    expect(Math.abs(mu(s)! - s.start!.mu)).toBeGreaterThan(200)
    expect(confirms(s)).toBe(false)                             // the prior is wrong: the probes stay samples
    expect(Object.keys(s.cards).length).toBe(0)                 // and nothing has been learned
  })
  it('a probe comes between revisions at random intervals: twenty answers when few surprises, five when many', () => {
    expect(gap(at(n5.mu))).toBe(EVERY_MAX)                      // the estimate is the level picked: no surprise yet
    let s = at(n5.mu)
    for (let i = 0; i < 6; i++) { const { el } = probe(s, 1 + i * DECAY)!, t = 1 + i * DECAY; s = { ...withSample(s, el, t), ...update(s, el, false, false) } }
    expect(surprise(s)).toBe(1); expect(gap(s)).toBe(EVERY_MIN) // the surprises have moved it: probes come often
    let hits = 0, n = 0
    for (let seed = 1; seed <= 30; seed++) {
      let st = { ...empty(), seed }
      for (let i = 0; i < 60; i++) { if (probeDue(st)) hits++; n++; st = { ...st, samples: { ...st.samples, ['k' + i]: i } } }
    }
    expect(hits / n).toBeGreaterThan(1 / EVERY_MAX - 0.02); expect(hits / n).toBeLessThan(1 / EVERY_MIN + 0.02)
  })
  it('the probes differ between visits, and stay put within one', () => {
    const now = 1_700_000_000_000, seeded = (seed: number) => ({ ...at(n5.mu), seed })
    const els = new Set(Array.from({ length: 12 }, (_, i) => probe(seeded(100 + i), now)?.el))
    expect(els.size).toBeGreaterThan(2)                         // a second visit asks another kanji
    expect(probe(seeded(7), now)?.el).toBe(probe(seeded(7), now + 1)?.el)   // and the same session the same one
  })
  it('the two priors are tested alternately: an odd sample of Chinese, an even of Japanese, and a Chinese one makes no card', () => {
    const zh = { ...at(n5.mu), zh: 2, seed: 3 }
    const first = probe(zh, 1)!                                    // no samples yet: even, so the Japanese prior
    expect(first.zh).toBe(false)
    const one = withSample(zh, first.el, 1)
    const second = probe(one, 1 + DECAY)!                          // one sample: odd, so the Chinese prior
    expect(second.zh).toBe(true)
    expect(Math.abs(zRankOf(second.el) - zhEdge(zh))).toBeLessThanOrEqual(BAND)
    const g = graded(one, second.el, 1 + DECAY, false, false, {}, true)
    expect(Object.keys(g.cards).length).toBe(0)                    // no card: the probe tests the prior, it does not teach
    expect(g.zm).toBeDefined()                                     // and the Chinese edge moved
  })
  it('a probe is drawn only in the script asked about', () => {
    const g = globalThis as unknown as { localStorage?: Storage }
    const only = (l: string) => { g.localStorage = { getItem: () => l, setItem: () => {} } as unknown as Storage }
    const zh2 = { ...at(n5.mu), zh: 2 }
    try {
      only('jp')   // Chinese is not asked about, so no Chinese probe: its edge is fitted from these answers instead
      expect(probe(at(n5.mu), 1)?.zh).toBe(false)
      expect(probeZh(zh2, 1)).toBeUndefined()
      only('zh')   // and the other way: Japanese is not asked about, so no Japanese probe either
      expect(typeof probeZh(zh2, 1)).toBe('string')
      expect(probe(at(n5.mu), 1)).toBeUndefined()
    } finally { delete g.localStorage }
  })
})