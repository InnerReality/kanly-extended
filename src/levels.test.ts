import { describe, expect, it } from 'vitest'
import { KANJI } from './data'
import { zRankOf } from './hanzi'
import { BEGINNER, EXPL, GUESS, LAMBDAS, LEAD, LEVELS, MUS, Phi, SLIP, TS, Z, assumed, draw, fitAll, interval, levelOf, mu, next, pKnown, pOf, posterior, reach, reachSd, sibling, sisterKnown, spread, standing, start, startAt, update, upcoming, zFit, zStart, zhEdge, pZh } from './levels'
import { confusions } from './siblings'
import { REV_MAX, REV_MIN, heldOut, holdRev, knewIt, learn, meet, newSeed, tickHold, type Answer, type Store } from './srs'

const empty: Store = { cards: {}, log: [] }

describe('levels', () => {
  it('a beginner starts with the most used kanji, each after its parts (木 before 本), with a little variety', () => {
    const first = upcoming(empty, 0, 12)
    console.log('beginner', first.join(''))
    expect(first.slice(0, 2)).toEqual(['人', '日'])           // the two most used, first whatever the seed
    expect(first).toEqual(expect.arrayContaining(['大', '木', '本']))
    expect(first.indexOf('木')).toBeLessThan(first.indexOf('本'))
    // a seed of its own (srs.ts newSeed) moves the tail of the list, so the same beginner asked twice gets a
    // different one: the same questions do not come back after every update
    expect(upcoming(empty, 0, 12)).not.toEqual(upcoming({ ...empty, seed: 931 }, 0, 12))
  })
  it('someone who knows 1000 kanji gets ones around the 1000th, pulled by usefulness (誰 俺 are taught late but used a lot)', () => {
    const s = { ...empty, mu: 1000 }
    // the jōyō ones: characters beyond jōyō (你 這 們) come in too, by how much Chinese uses them
    const next = upcoming(s, 0, 80).filter(el => KANJI[el] && !KANJI[el].zh).slice(0, 20)
    console.log('μ=1000', next.join(''), next.map(el => KANJI[el].level).join(' '))
    const lv = next.map(el => KANJI[el].level).sort((a, b) => a - b)
    expect(lv[lv.length >> 1]).toBeGreaterThan(900)
    expect(lv[lv.length >> 1]).toBeLessThan(1400)  // 1300 before; now some come in as parts of 麼 (麻) and the like
  })
  it('breadth brings other kanji, and few that are likely known', () => {
    const s = { ...empty, mu: 1000, T: 260 }
    const focused = new Set(upcoming(s, 0, 30)), wide = upcoming(s, 1, 30)
    console.log('τ=1', wide.map(el => KANJI[el]?.level).join(' '))
    expect(wide.filter(el => focused.has(el)).length).toBeLessThan(15)
    // nothing is left out for being likely known, but its weight is small: measured, 2 or 3 of the 30 are over 90%
    // (歳 and 険 at 92% and 91%, both written a lot), none at τ = 0
    expect(wide.filter(el => pKnown(el, 1000, 260) > 0.9).length).toBeLessThan(6)
    expect([...focused].every(el => pKnown(el, 1000, 260) <= 0.9)).toBe(true)
  })
  it('answers move the level towards the truth', () => {
    // a learner who knows exactly the 1200 easiest, starting from the N4 guess
    let s: Store = { ...empty, mu: 250 }
    for (let i = 0; i < 80; i++) {
      const el = upcoming(s, 0, 1)[0]
      const k = KANJI[el]
      s = k && k.level < 1200 ? knewIt(s, el, 0, update(s, el, true)) : learn(s, el, 0, k ? update(s, el, false) : {})
    }
    console.log('μ after 80 answers', Math.round(s.mu!), 'T', Math.round(s.T!))
    expect(Math.abs(s.mu! - 1200)).toBeLessThan(200)
    expect(pKnown('一', s.mu!)).toBeGreaterThan(0.99)
  })
})

it('takes what a learner of some level never got a card for as assumed, not new', () => {
  const blank: Store = { cards: {}, log: [] }
  expect(Object.keys(KANJI).filter(c => standing(blank, c) !== 'new')).toEqual([])  // a beginner assumes nothing
  const adv = startAt(blank, { mu: 1200, T: 200 })
  expect(standing(adv, '日')).toBe('assumed')
  expect(standing(adv, '亻')).toBe('assumed')  // a part, as known as the easiest kanji it is in
  expect(standing(adv, '鬱')).toBe('new')
  // μ is the number known: the easier half of the blurred edge is assumed, the harder half new
  expect(Object.keys(KANJI).filter(c => standing(adv, c) === 'assumed').length).toBeCloseTo(1200, -1)
  // likely but not surely known: assumed, and still to be asked
  const likely = Object.keys(KANJI).filter(c => pOf(adv, c) > 0.6 && pOf(adv, c) < 0.9)
  expect(likely.length).toBeGreaterThan(50)
  expect(likely.every(c => standing(adv, c) === 'assumed')).toBe(true)
  expect(Object.keys(KANJI).filter(c => pOf(adv, c) < 0.4).every(c => standing(adv, c) === 'new')).toBe(true)
  // a card says more than the level does
  expect(standing(learn(adv, '日', 0), '日')).toBe('learning')
  expect(standing(knewIt(adv, '日', 0), '日')).toBe('known')
})

it('always has a kanji to ask next while one has no card', () => {
  // a level past the end of the list, as two right answers at N1 give: every kanji is over 90% likely known
  const all: Store = { cards: {}, log: [], mu: Object.keys(KANJI).length + 500, T: 50 }
  expect(Object.keys(KANJI).every(c => pOf(all, c) > 0.9)).toBe(true)
  expect(upcoming(all, 0, 9).filter(c => KANJI[c]).length).toBeGreaterThan(0)
  // and what is surely known still waits for what is not: at N2 neither 日 nor 時 is among the next
  const n2 = startAt({ cards: {}, log: [] }, { mu: 978, T: 401 })
  const then = upcoming(n2, 0, 9)
  expect(then).not.toContain('日')
  expect(then).not.toContain('時')
})

/** The posterior the slow way: every pair of edges, of meaning and of reading, weighed one by one. */
function pairs(start: { mu: number; T: number }, answers: Answer[]) {
  const n = MUS.length, k = (MUS[1] - MUS[0]) / LEAD
  // the prior: of the lower edge, shared among the pairs that have it by how far the other is ahead
  const share = MUS.map((_, lo) => MUS.reduce((a, _, hi) => a + (hi > lo ? 2 : hi === lo ? 1 : 0) * Math.exp(-k * (hi - lo)), 0))
  const cells = LAMBDAS.flatMap(l => TS.map(t => {
    const ln = (x: number, e: number, right: 0 | 1, guess: number, slip: number) => { const p = Phi((x - e) / t) * (1 - slip - guess) + guess; return Math.log(right ? p : 1 - p) }
    const of = (pick: (a: Answer) => 0 | 1 | undefined, guess: number, slip: number) => MUS.map(x => answers.reduce((a, q) => a + (pick(q) === undefined ? 0 : ln(x, levelOf(q[0], l), pick(q)!, guess, slip)), 0))
    const m = of(a => a.length === 3 ? a[1] : undefined, 1 / 4, SLIP / 2), r = of(a => a[2], 1 / 4, SLIP / 2), one = of(a => a.length === 2 ? a[1] : undefined, GUESS, SLIP)
    const w: number[][] = MUS.map((_, i) => MUS.map((_, j) => { const lo = Math.min(i, j); return -(((MUS[lo] - start.mu) / 400) ** 2) / 2 - Math.log(share[lo]) - k * Math.abs(i - j) + one[lo] + m[i] + r[j] }))
    return { l, t, w, prior: -((Math.log(t / start.T) / Math.log(2)) ** 2) / 2 }
  }))
  const top = cells.reduce((a, c) => c.w.reduce((a, row) => row.reduce((a, x) => Math.max(a, x + c.prior), a), a), -Infinity)
  const by = LAMBDAS.map(l => {
    let z = 0, lo = 0, lead = 0, lt = 0
    for (const c of cells.filter(c => c.l === l)) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const q = Math.exp(c.w[i][j] + c.prior - top)
      z += q; lo += q * MUS[Math.min(i, j)]; lead += q * (MUS[i] - MUS[j]); lt += q * Math.log(c.t)
    }
    return { l, z, mu: lo / z, lead: lead / z, T: Math.exp(lt / z) }
  })
  const best = by.reduce((a, b) => b.z > a.z ? b : a)
  return { mu: best.mu, T: best.T, lam: best.l, mus: { m: best.mu + Math.max(0, best.lead), r: best.mu + Math.max(0, -best.lead) } }
}

/** The posterior as it was with one edge. */
function oneEdge(start: { mu: number; T: number }, answers: [string, 0 | 1][]) {
  const fits = LAMBDAS.map(l => {
    let w = -Infinity, cells: { m: number; t: number; lp: number }[] = []
    for (const m of MUS) for (const t of TS) {
      let lp = -(((m - start.mu) / 400) ** 2) / 2 - (Math.log(t / start.T) / Math.log(2)) ** 2 / 2
      for (const [ch, y] of answers) { const right = Phi((m - levelOf(ch, l)) / t) * (1 - SLIP - GUESS) + GUESS; lp += Math.log(y ? right : 1 - right) }
      cells.push({ m, t, lp }); w = Math.max(w, lp)
    }
    return { l, w, cells }
  })
  const top = Math.max(...fits.map(f => f.w))
  const by = fits.map(f => { let z = 0, m = 0, lt = 0; for (const c of f.cells) { const q = Math.exp(c.lp - top); z += q; m += q * c.m; lt += q * Math.log(c.t) } return { l: f.l, z, mu: m / z, T: Math.exp(lt / z) } })
  return by.reduce((a, b) => b.z > a.z ? b : a)
}

describe('two edges, of meaning and of reading', () => {
  const some = Object.keys(KANJI).sort((a, b) => levelOf(a) - levelOf(b))
  const at = (i: number) => some[i]
  it('answers saved as one say what they said: the same level, and neither edge ahead', () => {
    const answers: [string, 0 | 1][] = [[at(50), 1], [at(200), 1], [at(420), 1], [at(600), 0], [at(650), 1], [at(900), 0], [at(1400), 0]]
    for (const start of [{ mu: 609, T: 200 }, { mu: -450, T: 260 }, { mu: 2000, T: 100 }]) {
      const now = posterior(start, answers), then = oneEdge(start, answers)
      expect(now.mu).toBeCloseTo(then.mu, 6)
      expect(now.T).toBeCloseTo(then.T, 6)
      expect(now.lam).toBe(then.l)
      expect(now.mus).toEqual({ m: now.mu, r: now.mu })
    }
  })
  it('sums over all pairs of edges without visiting them', () => {
    const answers: Answer[] = [[at(50), 1, 1], [at(200), 1], [at(300), 1, 0], [at(420), 1, 0], [at(600), 0], [at(650), 1, 0], [at(900), 0, 1], [at(1400), 0, 0]]
    for (const a of [answers, answers.slice(0, 3), [], answers.map(([ch, m, r]): Answer => r === undefined ? [ch, m] : [ch, r, m])]) {
      const fast = posterior({ mu: 400, T: 200 }, a), slow = pairs({ mu: 400, T: 200 }, a)
      expect(fast.mu).toBeCloseTo(slow.mu, 6)
      expect(fast.T).toBeCloseTo(slow.T, 6)
      expect(fast.mus.m).toBeCloseTo(slow.mus.m, 6)
      expect(fast.mus.r).toBeCloseTo(slow.mus.r, 6)
      if (a.length) expect(fast.lam).toBe(slow.lam)
    }
    // the meaning and the reading are told apart by nothing but the answers
    const fit = posterior({ mu: 400, T: 200 }, answers), mirror = posterior({ mu: 400, T: 200 }, answers.map(([ch, m, r]): Answer => r === undefined ? [ch, m] : [ch, r, m]))
    expect(mirror.mus.m).toBeCloseTo(fit.mus.r, 6)
    expect(mirror.mus.r).toBeCloseTo(fit.mus.m, 6)
    expect(fit.mus.m).toBeGreaterThan(fit.mus.r)
    expect(fit.mus.r).toBe(fit.mu)
  })
  it('finds the meanings of someone who knows 1200 of them and reads 400', () => {
    let s: Store = startAt({ cards: {}, log: [] }, { mu: 400, T: 200 })
    expect(reach(s, 0).meaning).toBeCloseTo(reach(s, 0).readingJp, 5)  // nothing says yet that one is ahead
    let x = 7
    const rand = () => (x = (x * 16807) % 2147483647) / 2147483647
    const trace: string[] = []
    for (let i = 1; i <= 60; i++) {
      const el = upcoming(s, 0, 1)[0], k = KANJI[el]
      const meaning = !!k && (levelOf(el) < 1200 || rand() < 1 / 4), reading = !!k && (levelOf(el) < 400 || rand() < 1 / 4)
      s = meet(s, el, 0, meaning, reading, k ? update(s, el, meaning, reading) : {})
      if ([10, 20, 40, 60].includes(i)) trace.push(`${i}: meaning ${Math.round(s.mus!.m)} reading ${Math.round(s.mus!.r)}`)
    }
    console.log('knows 1200 meanings, 400 readings, from 400:', trace.join('  '))
    expect(s.mus!.r).toBe(s.mu)
    expect(Math.abs(s.mu! - 400)).toBeLessThan(250)
    expect(s.mus!.m - s.mus!.r).toBeGreaterThan(300)
    // by meaning more is assumed known, and more of text read
    const assumed = (of: 'm' | 'r') => Object.keys(KANJI).filter(c => standing(s, c, of) === 'assumed').length
    expect(assumed('m')).toBeGreaterThan(assumed('r') + 200)
    expect(reach(s, 0).meaning).toBeGreaterThan(reach(s, 0).readingJp + 0.05)
  })
})

describe('siblings', () => {
  it('a confusion of a kanji known well comes, one with no card yet', () => {
    // 情 and 晴 known: their look-alikes and sisters (清, 精, 請) have no card
    const known = knewIt(knewIt(empty, '情', 0), '晴', 0)
    expect(standing(known, '情')).toBe('known')
    const of = ['情', '晴'].flatMap(x => confusions(x).map(y => y.ch))
    const sib = sibling(known, new Set(Object.keys(known.cards)), new Set(['氵']), () => false, 0)
    console.log('sibling of 情 晴:', sib, 'greedy:', upcoming(known, 0, 1)[0])
    expect(sib && KANJI[sib.ch]).toBeTruthy()  // a kanji, not a part
    expect(of).toContain(sib!.ch)
    // the sound hint: 清 is a sister of both, through 青
    expect(sisterKnown(known, '清')).toBe(true)
    expect(sisterKnown(empty, '清')).toBe(false)
  })
  it('the draw is fixed by the state, so what comes does not flicker between renders', () => {
    expect(draw(7, 3)).toBe(draw(7, 3))
    expect(draw(7, 4)).not.toBe(draw(7, 3))
    expect(draw(8, 3)).not.toBe(draw(7, 3))
  })
  it('with no variation the queue stays greedy, and with it a confusion of a kanji known well comes instead', () => {
    const known = knewIt(knewIt(empty, '情', 0), '晴', 0)
    expect(upcoming({ ...known, seed: 3 }, 0, 4)).toEqual(upcoming({ ...known, seed: 9 }, 0, 4))  // nothing moves at none
    const greedy = next(known, 0, 0)
    let seed = 0
    while (draw(seed, 0) >= 0.4) seed++
    const hit = next({ ...known, seed }, 0, 1)
    console.log('greedy', greedy?.el, 'through', hit?.hook, hit?.el)
    // what comes is a confusion of a kanji known well, and not the greedy pick
    expect(hit?.hook && ['情', '晴'].flatMap(x => confusions(x).map(y => y.ch))).toContain(hit!.hook!.ch)
    expect(hit?.el).not.toBe(greedy?.el)
  })
it('the level is an interval that narrows as answers come in, and the queue aims below and above it', () => {
    const byRank = Object.keys(KANJI).sort((a, b) => levelOf(a) - levelOf(b))
    const at = (r: number) => byRank[r]!
    // a learner who knows exactly the 1200 easiest, answering kanji near their own frontier, from either side
    let s: Store = startAt(empty, { mu: 1200, T: 200 })
    const sds: number[] = []
    for (let i = 0; i < 40; i++) {
      const el = at(1200 + ((i % 5) - 2) * 60)
      s = { ...s, ...update(s, el, levelOf(el) < 1200, levelOf(el) < 1200) }
      sds.push(spread(s))
    }
    console.log('spread after 1, 2, … 40 answers', sds.map(Math.round).join(' '))
    const fresh = startAt(empty, { mu: 1200, T: 200 })
    expect(spread(s)).toBeLessThan(spread(fresh))      // forty answers, where the prior alone is 400 wide
    expect(spread(s)).toBeLessThan(sds[9])             // and narrower than after ten
    const iv = interval(s)
    expect(iv.hi - iv.lo).toBeCloseTo(2 * Z * iv.sd, 6)
    expect(iv.n).toBe(40)
    expect(mu(s)).toBeGreaterThan(1000)                // the answers pull the level towards the truth
    // what is known of text carries its own spread, small once the level is sure
    expect(reachSd(s)).toBeGreaterThan(0)
    expect(reachSd(s)).toBeLessThan(0.05)
    // the queue's own edge: the fit itself with no answer yet, and a draw over the interval with answers, capped
    expect(assumed({ ...empty, mu: 1200 })).toBe(1200)
    expect(Math.abs(assumed(s) - mu(s))).toBeLessThanOrEqual(Math.min(Z * spread(s), EXPL))
  })
  it('an answer moves the level by what it surprises, and that depends on the prior', () => {
    const at = (l: { mu: number; T: number }) => startAt(empty, { mu: l.mu, T: l.T })
    const novice = at(LEVELS[0]!), n4 = at(LEVELS.find(l => l.label.startsWith('JLPT N4'))!), n1 = at(LEVELS.find(l => l.label.startsWith('JLPT N1'))!)
    const one = (from: Store, ch: string, ok: boolean) => ({ ...from, ...update(from, ch, ok, ok) })
    console.log('novice 人 right', mu(one(novice, '人', true))?.toFixed(0), 'wrong', mu(one(novice, '人', false))?.toFixed(0))
    console.log('n4 人 right', mu(one(n4, '人', true))?.toFixed(0), 'wrong', mu(one(n4, '人', false))?.toFixed(0))
    console.log('n1 人 right', mu(one(n1, '人', true))?.toFixed(0), 'wrong', mu(one(n1, '人', false))?.toFixed(0),
      '幾 right', mu(one(n1, '幾', true))?.toFixed(0), 'wrong', mu(one(n1, '幾', false))?.toFixed(0))
    // a novice answering 人 right is told their edge is above it; failing it moves the edge down, and little else
    expect(mu(one(novice, '人', true))!).toBeGreaterThan(mu(novice)!)
    expect(mu(one(novice, '人', false))!).toBeLessThan(mu(novice)!)
    // from N4 the edge already stands above 人, so failing it is the surprise and passing it the mild one
    expect(mu(one(n4, '人', false))!).toBeLessThan(mu(one(n4, '人', true))!)
    // from N1 a slip on 人 says little — the prior already rules a low edge out — while failing a rare kanji is the
    // surprise, and passing 人 says nothing at all
    expect(Math.abs(mu(one(n1, '幾', false))! - mu(n1)!)).toBeGreaterThan(Math.abs(mu(one(n1, '人', false))! - mu(n1)!))
    expect(Math.abs(mu(one(n1, '人', true))! - mu(n1)!)).toBeLessThan(20)
    // and a surprising right answer leaves the interval wider: more kanji have to be answered to be sure
    expect(spread(one(n4, '幾', true))).toBeGreaterThan(spread(one(n4, '人', true)))
  })
  it('the questions differ between visits and stay put within one (a seed of its own)', () => {
    const s = startAt(empty, { mu: 1200, T: 200 })
    const q = (seed: number) => upcoming({ ...s, seed }, 0, 12)
    expect(q(7)).toEqual(q(7))                                     // the same seed: the same questions
    expect(q(7)).not.toEqual(q(931))                               // a different seed: different ones
    expect(assumed({ ...s, seed: 7 })).toBe(1200)                   // no answer yet: the frontier the list picked
    expect(newSeed()).not.toBe(newSeed())
    expect(newSeed()).toBeGreaterThanOrEqual(0)
    expect(newSeed()).toBeLessThan(2 ** 31)
  })
})

describe('two priors', () => {
  const blank: Store = { cards: {}, log: [] }
  it('the Chinese frontier stands in the Chinese order, at the characters the level has met', () => {
    const s = { ...blank, zh: 2 }
    console.log('HSK 2', ['人', '時', '政', '顔', '織', '駅'].map(c => `${c} ${pZh(s, c).toFixed(2)}`).join(' '))
    expect(pZh(s, '人')).toBeGreaterThan(0.9)            // the fifth most used character
    expect(pZh(s, '時')).toBeGreaterThan(0.9)            // the twenty-sixth
    expect(pZh(s, '政')).toBeGreaterThan(0.9)            // the seventy-eighth: on HSK 4, but written often
    expect(pZh(s, '顔')).toBeLessThan(0.1)               // the 1461st: beyond a frontier at the 627 HSK 2 has met
    expect(pZh(s, '駅')).toBeLessThan(0.01)              // the 3113rd
    expect(pZh(blank, '人')).toBeLessThan(0.001)         // no Chinese level: the frontier stands below the order, so
                                                         // even the fifth most used character is unknown in Mandarin
    // the frontier is a position in the order, not a level: the number of characters the level has met
    expect(zhEdge(s)).toBe(zStart(2))
    expect(zStart(0)).toBeLessThan(0)                    // and none yet stands below the front of the order
    expect(zStart(1)).toBeLessThan(zStart(2))
    expect(zStart(7)).toBeGreaterThan(zStart(3))
    expect(zhEdge(s)).toBeLessThanOrEqual(zRankOf('駅') + 1)
  })
  it('the Chinese edge moves on answers whatever script they were asked in', () => {
    const s = startAt(blank, { mu: 245, T: 189 })   // no Chinese level: the frontier stands below the order
    const answers = [['人', 1, 1], ['時', 1, 1], ['生', 1, 1]] as Answer[]
    const fit = fitAll(s, answers)
    // second-hand evidence: a Chinese native practising Japanese only still knows some Chinese, and these answers
    // say so, so the edge rises from below the order
    expect(fit.zm).toBeGreaterThan(zhEdge(s))
    expect(zhEdge({ ...s, ...fit })).toBeGreaterThan(zhEdge(s))
    // and the same answers move it when the level is set to none: Mandarin turned off is not knowledge turned off
    expect(zFit(0, answers, fit.mus!.m)).toBeGreaterThan(zStart(0))
    // the Japanese edge rises too from these answers, so the two are fitted together, not one after the other
    expect(fit.mu).toBeGreaterThan(s.mu!)
  })
  it('the meaning is known in either language, and the two are joined, not taken as the higher', () => {
    const n4 = { ...startAt(blank, { mu: 245, T: 189 }), zh: 2 }
    const jpOnly = { ...n4, zh: 0 }
    console.log('joined', ['人', '顔', '始', '駅'].map(c => `${c} ${pOf(n4, c, 'm').toFixed(2)} / ${pOf(jpOnly, c, 'm').toFixed(2)}`).join(' '))
    // 顔 is beyond the Japanese frontier and on the Chinese one: the join lifts it above either alone
    expect(pOf(n4, '顔', 'm')).toBeGreaterThan(pOf(jpOnly, '顔', 'm'))
    expect(pOf(n4, '顔', 'm')).toBeGreaterThan(pZh(n4, '顔'))
    expect(pOf(n4, '人', 'm')).toBeGreaterThan(pKnown('人', n4.mu!))
    // a reading is not lifted by Chinese knowledge: no Mandarin word gives a Japanese one, so the reading is the
    // same with and without the Chinese level
    expect(pOf(n4, '顔', 'r')).toBe(pOf({ ...n4, zh: 0 }, '顔', 'r'))
    expect(pOf(n4, '顔', 'm')).toBeGreaterThan(pOf({ ...n4, zh: 0 }, '顔', 'm'))
  })
  it('answers about kanji a Chinese level covers do not inflate the Japanese edge', () => {
    const s = { ...startAt(blank, { mu: -450, T: 260 }), zh: 2 }
    const answers = [['人', 1, 1], ['時', 1, 1], ['学', 1, 1]] as Answer[]
    const joined = posterior(start(s), answers, zhEdge(s)), without = posterior(start(s), answers)
    console.log('fit μ with cn', joined.mu.toFixed(0), 'sd', joined.sd.toFixed(0), '| without', without.mu.toFixed(0), 'sd', without.sd.toFixed(0))
    // the beginner's prior says the edge is far below 人; three right answers on HSK 1 kanji say nothing about it,
    // since the Chinese level covers them: the edge stays where the prior put it
    expect(Math.abs(joined.mu! - BEGINNER)).toBeLessThan(60)
    // unweighted, the same answers say the edge is above 人, and the Japanese edge is inflated by a language it
    // does not belong to
    expect(without.mu!).toBeGreaterThan(50)
    // a kanji neither frontier covers is evidence for the Japanese edge all the same
    const rare = posterior(start(s), [['人', 1, 1], ['駅', 0, 0]], zhEdge(s))
    expect(rare.mu!).toBeLessThan(joined.mu!)
  })
  it('the Chinese edge is fitted to the answers, over the ranks of the Chinese order', () => {
    const n4 = { ...startAt(blank, { mu: 245, T: 189 }), zh: 2 }
    const answers = [['人', 1, 1], ['顔', 1, 1], ['駅', 1, 1]] as Answer[]
    console.log('zFit', Math.round(zFit(2, answers, n4.mu!)), 'from', Math.round(zhEdge(n4)))
    expect(zFit(2, answers, n4.mu!)).toBeGreaterThan(zStart(2))            // the frontier rises
    expect(zFit(2, answers, n4.mu!)).toBeLessThanOrEqual(zStart(7))
    // answers that say the characters are not known pull the frontier back down
    const down = [['人', 0, 0], ['顔', 0, 0], ['駅', 0, 0]] as Answer[]
    expect(zFit(2, down, n4.mu!)).toBeLessThan(zStart(2))
  })
  it('an answer that contradicts the other prior moves the Chinese frontier', () => {
    const s0 = { ...startAt(blank, { mu: 245, T: 189 }), zh: 2 }
    const after = update(s0, '人', false, false)
    console.log('one wrong on 人', Math.round(zhEdge(s0)), '→', Math.round(after.zm!))
    // 人 is the fifth most used character and the Japanese prior knows it: missing it says the Chinese frontier
    // stands lower, not that the kanji is unknown
    expect(after.zm!).toBeLessThan(zhEdge(s0))
  })
  it('a Chinese-only learner is asked the characters a Japanese beginner does not cover', () => {
    const zhOnly = { ...startAt(blank, { mu: -450, T: 260 }), zh: 4 }
    const then = upcoming(zhOnly, 0, 12)
    console.log('HSK 4 beginner', then.join(''))
    // 政 and 社 are written often and stand within the frontier: assumed, not asked first
    expect(standing(zhOnly, '政')).toBe('assumed')
    expect(standing(zhOnly, '社')).toBe('assumed')
    // 駅 stands past the frontier at the characters HSK 4 has met, and the Japanese beginner does not cover it
    expect(standing(zhOnly, '駅')).toBe('new')
    expect(then.slice(0, 6).every(el => pOf(zhOnly, el, 'm') < 0.5)).toBe(true)
  })
})

it('the reading is counted for each language apart: the Japanese by its frontier, the Mandarin by the Chinese one', () => {
  const blank: Store = { cards: {}, log: [] }
  const n4 = startAt(blank, { mu: 245, T: 189 })
  const noZh = reach(n4, 0)
  expect(noZh.readingZh).toBeLessThan(0.0001)                       // no Chinese level picked: the frontier stands
                                                                   // below the order, so nothing is read in Mandarin
  const zh2 = reach({ ...n4, zh: 2 }, 0)
  expect(zh2.readingZh).toBeGreaterThan(0)
  expect(zh2.readingZh).toBeLessThan(zh2.meaning)                   // the Mandarin reading, behind the meaning
  // the Mandarin share rises with the level picked, and the Japanese one does not move with it
  const zh5 = reach({ ...n4, zh: 5 }, 0)
  expect(zh5.readingZh).toBeGreaterThan(zh2.readingZh)
  expect(zh5.readingJp).toBe(noZh.readingJp)
  // a card's own memory of the pinyin counts for the Mandarin reading, once it has been asked (Card.z)
  const card: Store = { cards: { 時: { id: '時', m: { s: 3, t: 0 }, z: { s: 3, t: 0 }, reps: 1, lapses: 0 } }, log: [] }
  const held = reach(card, 0).readingZh, gone = reach(card, 3 * 86_400_000).readingZh
  expect(held).toBeGreaterThan(0.5 * (KANJI['時'].freq ?? 0))
  expect(gone).toBeLessThan(held)
})

/*
A kanji asked in reverse is held out of the stream for a gap of 5 to 8 questions (srs.ts, holdRev): the same answer
kanji is not asked twice running in a reversed quiz. Forward questions set no hold — only `holdRev` does — and every
question answered counts the hold down, `tickHold`.
*/
describe('the reversed hold', () => {
  it('a reversed ask holds its kanji out for a gap of 5 to 8 questions, and every answer counts it down', () => {
    const s = knewIt(empty, '情', 0)
    expect(heldOut(s, '情')).toBe(false)                       // nothing held before any reversed ask
    expect(tickHold(s)).toBe(s)                                // a forward answer sets no hold and moves none
    for (let i = 0; i < 200; i++) {
      const left = holdRev(s, '情').revHold!.left
      expect(left).toBeGreaterThanOrEqual(REV_MIN)
      expect(left).toBeLessThanOrEqual(REV_MAX)
    }
    let t = holdRev(s, '情')
    expect(heldOut(t, '情')).toBe(true)
    expect(heldOut(t, '晴')).toBe(false)                       // the hold is one kanji, not the whole stream
    let n = 0
    while (heldOut(t, '情')) { t = tickHold(t); n++ }
    expect(n).toBeGreaterThanOrEqual(REV_MIN - 1)              // questions counted down before it may come back
    expect(n).toBeLessThanOrEqual(REV_MAX - 1)
    expect(tickHold(t).revHold).toBeUndefined()                // nothing left to count
  })
  it('a held kanji is passed over in the queue, and the hold gives way when it is all there is', () => {
    const now = 10 * 86_400_000  // ten days on: the cards are due, so the queue has cards to choose between
    const two = knewIt(knewIt(empty, '情', 0), '晴', 0)
    const plain = next(two, now, 0, { fresh: false })!
    const held = next({ ...two, revHold: { id: plain.el, left: 6 } }, now, 0, { fresh: false })!
    expect(held.el).not.toBe(plain.el)                         // passed over for the other card
    // the learner's only card is held: asked after all, rather than the stream going quiet
    const one = knewIt(empty, '情', 0)
    expect(next({ ...one, revHold: { id: '情', left: 6 } }, now, 0, { fresh: false })?.el).toBe('情')
  })
})
