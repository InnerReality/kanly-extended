import { COMP, D, KANJI, ORDER, POS, extraStrokes, type Tree } from './data'
import { HANZI, ZORD, zRankOf } from './hanzi'
import { inScript, lang } from './lang'
import { confusions, type Sib } from './siblings'
import { B, held, heldOut, missedFor, recall, status, statusZh, type Answer, type Aspect, type Status, type Store } from './srs'

/*
What to learn next, at any level.

Every kanji has a difficulty rank, 0 for the one learners know first, in an order that mixes the curriculum and
frequency (λ, see LAMBDAS; both fitted in build_data.py).
A learner who knows about μ kanji knows kanji k with probability

  p(k) = Φ((μ − level(k)) / T)

a step at μ blurred by a Gaussian of width T: a Fermi sea with disorder rather than heat. Ranks make the
density of states flat, so μ is the number of kanji known. On the official lists a Gaussian edge fits slightly
better than the Fermi–Dirac one, 1 / (1 + e^((level − μ)/T)), and its tail is lighter: a list missing a kanji
500 ranks below its edge happens about once in 500, which the Fermi tail overestimates 10 times, and that tail
is what made someone who knows 1000 kanji get asked about 人. Official lists are blurred by T = 110–530.

Each kanji not yet seen gets the weight: expected usefulness per expected effort,

  w = (1 − p) f / ((1 − p) cost^α + p ρ)       (in logs, plus τ g)

f is its share of all kanji in running text (wordfreq), as on the card's "% of text": what a reader meets, verb
forms included (食べて, 言った).
cost is what its shape takes to learn given what is known: a known part is one chunk, an
unknown one its strokes. ρ is the effort of a quiz on a kanji already known, relative to learning a one-chunk kanji. A known
card is cheap, so a frequent kanji is worth showing even if it is probably known: in simulation, with ρ = 0.3,
this finds 13–34% more useful kanji per unit of effort than counting cards, at about 2 cards shown per new one.
(ρ = 0.1 gains more, but asks someone who knows 1000 kanji whether they know 人.) g is Gumbel noise fixed per kanji: τ > 0 samples ∝ w^(1/τ), so easier and harder
ones show up too. τ = 0 takes the best one; for a beginner (p ≈ 0) that is frequency order, each kanji after its parts. Variety has a price:
in simulation τ = 0.25, 0.5, 1 learn 3%, 10%, 25% less usefulness per effort, even when the difficulty ranks are
off by ±400 for the learner (the posterior already makes uncertain, useful kanji worth checking).

Siblings enter the queue, not by noise alone. With the variation set, at 0.4 τ of the time (SIBLING), the first pick
is replaced by a confusion of a kanji the learner knows well — a card whose memory lasts a day or more — that has no
card yet: a look-alike or a sound sister (siblings.ts), asked beside the one it is confused with. A kanji whose sound
sister is known already has its reading cheaper to learn, the sound being there, and its weight says so (SISTER).
Both are deterministic given their inputs: the draw is keyed on the seed and the answers so far, so nothing flickers
between renders of one question. The seed is a fresh one each time the app is opened (App.tsx), so the same level asked
on two visits gives different questions instead of the same ones every visit.

λ, μ and T come from the posterior given the quiz answers so far (right = 1, else 0, allowing a lucky guess and a
slip), computed exactly
on a grid, with a prior centred on the starting level picked (a list's μ, give or take 400; its T within a
factor of 2). Fitting T pays off: in simulation, for a learner with a blurred frontier (T = 350) a fixed
T = 150 finds 30% less useful kanji in 300 cards, while a fitted T stays within 3% of the true one. Fitting λ gives a
reader 30–34% more usefulness in 150 quiz cards than a fixed λ = 0.5, a course learner 7–19%.

The level is an interval, not a point. Two answers leave its spread in the hundreds of kanji, eighty in the tens,
so the queue assumes an edge drawn over that interval — below the level and above it alike, and capped at EXPL = 200
kanji, since a wide interval is no licence to ask about anything — and questions come from either side while the fit
is loose, and from the fit itself once it is tight (assumed, interval, reachSd below).

Two edges, not one. A kanji is known by its meaning and by its reading, and one often runs ahead of the other (who
reads Chinese, or learned kanji by keywords, knows what most mean and how few are read). So there is an edge for each,
μ_m and μ_r, in the same order and with the same blur:

  p_m(k) = Φ((μ_m − level(k)) / T)        p_r(k) = Φ((μ_r − level(k)) / T)

and a kanji is known in both, which is what μ and p above are about, up to the lower of the two. The first quiz asks
both, and each answer is evidence about its own edge. Before any answer the two are the same, a lead of n kanji
exp(−n / LEAD) as likely as none (LEAD = 300); 20 answers with the meaning right and the reading wrong move them
apart by hundreds (levels.test.ts).

Two priors, joined. A learner knows kanji in two languages at once — Japanese by a course (N5, N4 …) and Chinese by
HSK — and the first quiz asks "do you know this kanji?", an answer that can come from either. So the chance it is
known is not one Fermi sea but the two joined:

  p(known) = 1 − (1 − p_jp)(1 − p_cn)

with p_jp the Japanese edge above, in the difficulty order, and p_cn the Chinese one in the Chinese order — the
characters by how often they are written in Chinese (zhfreq.json, ZBY below) — its frontier at the number of
characters the HSK level picked has met. An answer is attributed to the language it came from: one about a kanji the
Chinese frontier covers says little about the Japanese edge, and the estimates are not inflated by what the other
language already gives (posterior, w below).
*/
export const T = 260
export const ALPHA = 0  // how much strokes count as effort: 0 = by frequency alone (parts still come first), 1 = per stroke
export const RHO = 0.3
export const BEGINNER = -450

/** Starting points: each official list as a Fermi sea, its edge and blur fitted in build_data.py
 * (JLPT N3: μ = 609, T = 367; kentei lists are sharper, since kentei level is part of the difficulty). */
export const LEVELS: { label: string; mu: number; T: number }[] = [
  { label: 'beginner', mu: BEGINNER, T },
  ...D.levels.official.map(o => ({ label: `${o.name}, ${o.n} kanji`, mu: o.mu, T: o.T })),
]
/** How much of the variation setting lets a sibling in, and not τ itself: "most varied" (τ = 1) still leaves most of
 * its picks to usefulness. */
export const SIBLING = 0.4
/** What a known sound sister is worth in the weight of a kanji never seen: 清 after 情 or 晴, both セイ from 青. */
export const SISTER = 0.3
/** A little of the draw on every pick, whatever the breadth (τ): enough that the same questions do not come back on
 * every visit — the seed is a fresh one each opening (srs.ts newSeed) — and small enough that "most used first" is
 * still mostly that, the first picks staying among the most used kanji. */
export const JITTER = 0.03

export const BREADTH: { label: string; tau: number }[] = [
  { label: 'most used first', tau: 0 },
  { label: 'a little more varied, 3% slower', tau: 0.25 },
  { label: 'more varied, 10% slower', tau: 0.5 },
  { label: 'most varied, 25% slower', tau: 1 },
]

/** Two orders of difficulty, both ranks: by curriculum (`level`, what courses teach first) and by frequency
 * (`flevel`, what reading meets first: 俺 and 誰 are taught late but met early). A learner's order is a mix,
 * λ = 0 the curriculum, 1 frequency, fitted from her answers with μ and T. Ranks keep μ the number known for any λ. */
export const LAMBDAS = [0, 0.25, 0.5, 0.75, 1]
export const LAMBDA = 0.5
const BY = LAMBDAS.map(l => Object.keys(KANJI).sort((a, b) =>
  (1 - l) * KANJI[a].level + l * KANJI[a].flevel - (1 - l) * KANJI[b].level - l * KANJI[b].flevel || KANJI[a].level - KANJI[b].level))
/** Difficulty of anything learnable, per λ: a part is as hard as the easiest kanji using it. */
const LEVEL = BY.map(order => {
  const at = new Map(order.map((c, i) => [c, i]))
  return new Map<string, number>(ORDER.map(el => [el, at.get(el) ?? Math.min(...(COMP[el]?.usedIn ?? []).map(c => at.get(c) ?? Infinity))]))
})
const li = (lam: number) => LAMBDAS.reduce((b, l, i) => Math.abs(l - lam) < Math.abs(LAMBDAS[b] - lam) ? i : b, 0)
/** Kanji from easiest to hardest, for a mix λ. */
export const byLevel = (lam = LAMBDA) => BY[li(lam)]
export const levelOf = (el: string, lam = LAMBDA) => LEVEL[li(lam)].get(el) ?? Infinity

/** ln Φ(z), the log of the standard normal CDF, accurate in the far left tail (erfc as in Numerical Recipes). */
export function logPhi(z: number): number {
  const x = -z / Math.SQRT2, t = 1 / (1 + 0.5 * Math.abs(x))
  const ln = Math.log(t) - x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 +
    t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))  // ln erfc(|x|)
  return x >= 0 ? ln - Math.LN2 : Math.log1p(-Math.exp(ln) / 2)
}
export const Phi = (z: number) => Math.exp(logPhi(z))
export const pKnown = (el: string, mu: number, t = T, lam = LAMBDA) => Phi((mu - levelOf(el, lam)) / t)

/** Fixed noise per kanji, the same every visit, so the upcoming list does not jump around. */
const gumbel = (el: string, seed: number) => {
  let h = 2166136261 ^ seed
  for (const c of el) h = Math.imul(h ^ c.codePointAt(0)!, 16777619)
  const u = ((h >>> 0) + 0.5) / 2 ** 32
  return -Math.log(-Math.log(u))
}

/** A number 0–1, the same trick as the noise above keyed on the state instead of the kanji: the seed and the answers
 * so far give the same draw every time, and a new one only once something is answered. */
export const draw = (seed: number, ...xs: number[]) => {
  let h = 2166136261 ^ seed
  for (const x of xs) { h = Math.imul(h ^ (x | 0), 16777619); h = Math.imul(h ^ (x >>> 16), 16777619) }
  return ((h >>> 0) + 0.5) / 2 ** 32
}

/** Whether a sound sister of this kanji is known already: its reading is the sound the learner has. */
export const sisterKnown = (s: Store, ch: string) => confusions(ch).some(x => x.kind === 'sister' && standing(s, x.ch) === 'known')

/** A confusion of a kanji known well — a card whose memory lasts a day or more, as status says in srs.ts — that has
 * no card yet: a look-alike or a sound sister worth a question of its own beside the one it is confused with. The
 * most useful of them, with the queue's own noise keyed on the seed and the answers, so the same state gives the
 * same one. Undefined when there is none, and then the pick stays the greedy one. */
export function sibling(s: Store, seen: Set<string>, shapes: Set<string>, known: (el: string) => boolean, tau: number): Sib | undefined {
  const m = mu(s), t = temp(s), l = lam(s), seed = s.seed ?? 0, n = s.answers?.length ?? 0
  let best: Sib | undefined, top = -Infinity
  for (const el of Object.keys(s.cards)) {
    if (standing(s, el) !== 'known') continue
    for (const x of confusions(el)) {
      if (!KANJI[x.ch] || seen.has(x.ch) || shapes.has(x.ch)) continue
      const w = lnNew(KANJI[x.ch].freq, 1 - pKnown(x.ch, m, t, l), cost(KANJI[x.ch].tree, known) ** ALPHA) + tau * gumbel(x.ch, seed + n)
      if (w > top) { top = w; best = x }
    }
  }
  return best
}

const chunks = (t: Tree, known: (el: string) => boolean): number =>
  known(t.el) ? 1 : cost(t, known)

/** What a kanji's shape takes to learn: its own extra strokes plus a chunk or the strokes of each part. */
export const cost = (t: Tree, known: (el: string) => boolean): number =>
  !t.kids.length ? t.strokes : extraStrokes(t) + t.kids.reduce((a, k) => a + chunks(k, known), 0)

const walk = (t: Tree, out: Set<string>) => { out.add(t.el); t.kids.forEach(k => walk(k, out)) }

/** How many kanji were known before: meaning and reading both, or the one asked for (of). */
export const mu = (s: Store, of?: Aspect) => (of && s.mus ? s.mus[of] : s.mu) ?? BEGINNER
export const temp = (s: Store) => s.T ?? T
export const lam = (s: Store) => s.lam ?? LAMBDA
/* The Chinese order: the characters by how often they are written in Chinese (hanzi.ts, ZORD, data/zhfreq.json), so
the frontier is a position in that order and the density of states is flat along it, as on the Japanese side. The HSK
level picked on the first screen says how many characters the learner has met: HSK 3 has 943 of them, so the frontier
stands at the 943rd most used character. A character the dictionary does not know stands past the end of the order. */
// how many characters stand at or below the frontier for each level picked: the level's own list, counted among the
// characters that have a Chinese frequency
const ZCOUNT = new Map(Array.from({ length: 10 }, (_, n) => [n, ZORD.filter(c => (HANZI[c]?.hsk || 8) <= n).length]))
/** How many characters stand at or below the frontier for the level picked: the level's own list counted among the
 * characters that have a Chinese frequency. None yet — the level 0, or none given — stands four blurs below the
 * front of the order, so that nothing is assumed known in Chinese (the most used character is one in fifty thousand),
 * and the answers move the frontier up from there. */
export const zStart = (level?: number) => (level ?? 0) <= 0 ? -4 * WZ : (ZCOUNT.get(level ?? 0) ?? ZORD.length)
/** The HSK levels asked about, none yet being 0: the same list on the first screen (Learn.tsx, Start) and in settings
 * (Settings.tsx), where the level can be set again. HSK 7 stands for 7–9, the whole of the list above it. */
export const HSK = [1, 2, 3, 4, 5, 6, 7]
/** How wide the Chinese frontier is taken to be, in characters of the Chinese order: half known at the frontier,
 * hardly known WZ above it. */
export const WZ = 250
/** The Chinese edge: where the frontier of Chinese knowledge stands, as a rank in the Chinese order — the level
 * picked on the first screen (zStart), moved by the answers and the probes that test it (probe.ts, zFit). */
export const zhEdge = (s: Store) => s.zm ?? zStart(s.zh)
/** The chance a Mandarin reading was known before: the Chinese frontier over the order, blurred by WZ. A curve, where
 * it was a step (0.9 within the level, 0.3 one above): a frontier is not a line drawn between two levels, and the
 * characters just above it are met in the words of the level below. It stands whatever script is asked about
 * (lang.ts): Mandarin turned off says nothing of what the learner knows in Chinese, and a store with no Chinese level
 * stands at the front of the order and is moved by the answers. */
export const pZh = (s: Store, el: string) => pCn(el, zhEdge(s))
/** The chance the character is known in Chinese, at the Chinese edge: the frontier over the order, blurred. */
const pCn = (el: string, cn: number) => Phi((cn - zRankOf(el) + 0.5) / WZ)
/** The chance the meaning is known: the Japanese edge, joined with the Chinese one. Either frontier covers it, so
 * they are joined and not taken as the higher: 1 − (1 − p_jp)(1 − p_cn). Both frontiers stand whether or not the
 * script is asked about (lang.ts): a Chinese native practising Japanese only still knows the characters Chinese
 * covers, and turning Japanese off does not say they know none of it. */
export const pMean = (el: string, mu: number, t: number, lam: number, cn: number) => {
  const jp = pKnown(el, mu, t, lam)
  return 1 - (1 - jp) * (1 - pCn(el, cn))
}
/** p(known) for this learner: meaning and reading both, or the one asked for (of). The meaning is known in Japanese
 * or in Chinese; the Japanese reading by the Japanese level alone, since no Chinese knowledge gives it. */
export const pOf = (s: Store, el: string, of?: Aspect) => {
  const p = pMean(el, mu(s, of), temp(s), lam(s), zhEdge(s))
  return of === 'r' ? pKnown(el, mu(s, of), temp(s), lam(s)) : p
}
export const standingZh = (s: Store, el: string): Standing => statusZh(s, el) ?? (pZh(s, el) > 0.5 ? 'assumed' : 'new')

/*
One queue. What is asked next is one item, never seen or seen before: the one with the largest weight, in logs plus
τ g as above.

A kanji never seen has the weight above: f (1 − p) over the effort, p the chance it was known before.

A card's turn comes as its recall (srs.ts) falls: that of its meaning or of its reading, whichever is weaker. With q the
recall lost, 1 − exp(−t/s), its weight is

  w = f exp(−(q̂ − q) / δ)   while q < q̂,      w = f (1 + q − q̂)   from then on.

Until its recall has fallen by q̂ a card is put off exponentially (a Boltzmann factor, δ its temperature in units
of recall); from then on it goes before any new kanji no more often written. A card written r times more often
than the next new kanji comes up ln(r) δ sooner: at q̂ = 0.07, δ = 0.01 the most written kanji are asked at about
97% recall, the rarest at 93%.

Why q̂ and not the recall at which a question does the most for the memory: a recall at chance 1 − q multiplies
the memory time by 1 + B q, so the memory gained per effort, (1 − q) ln(1 + B q) / (q + (1 − q) ρ), peaks at
q* ≈ 0.2 (Q_BEST). But a learner comes back once a day, not at the best moment, and what waits a day at q = 0.2
is often gone. Simulated (memory.test.ts: 40 units of effort a day for 120 days, memory following srs.ts;
GRID=1 prints the other values tried), read at the start of a session:

                                        cards   text on cards readable   questions on cards failed
  a beginner            ladder            404   63%                       39%
                        q̂ = 0.07          710   81%                       24%
                        q̂ = 0.2           625   74%                       39%
  knows 800 kanji       ladder            650   13%                       54%
  (400 never asked)     q̂ = 0.07          966   24%                       21%

δ has to stay well under q̂: at δ = 0.02 with q̂ = 0.05 the most written cards are asked over and over at more
than 95% recall and little new is learned. The ladder is the scheduler this replaced: 1 minute, 10 minutes, a
day, then × 2.5, whatever is due first. The memory simulated is the model's own, so this shows the queue uses
the model well, not that the model is right about people.
*/
const effortOf = (q: number, teach = 1) => q * teach + (1 - q) * RHO
/** The recall lost, q*, at which asking a card gains the most memory per effort (for the record: the queue asks sooner). */
export const Q_BEST = Array.from({ length: 99 }, (_, i) => (i + 1) / 100)
  .reduce((best, q) => (1 - q) * Math.log(1 + B * q) / effortOf(q) > (1 - best) * Math.log(1 + B * best) / effortOf(best) ? q : best, 0.01)
/** The recall lost at which a card's turn comes, and how sharply it is put off before that. */
export const Q_ASK = 0.07
export const DELTA = 0.01
/** A card is not asked at all until this much of its recall is lost. Being put off is a factor, e^(−q̂/δ) at the
 * least, and a card written a thousand times more often than anything new still won with it: someone who knew every
 * kanji shown was asked 俺 again and again, each right answer at full recall changing nothing. With nothing left
 * that is worth a question there is nothing to ask, until time has passed. */
export const Q_MIN = 0.01
/** A card missed again and again is asked at longer and longer waits: its weight is divided by (1 + missed for / time
 * since it was asked)^SPACING, so the next wait is of the order of the time it has been missed for, and the waits grow
 * about as 1, 2, 4, 8 … with no steps set. Asked every minute, a reading missed was right 40% of the time, then 32%,
 * then 20%: the minute's drill taught nothing, and took the place of every new kanji. */
export const SPACING = 2

/** ln of the weight of a kanji never seen, of use f, not known with chance q, that takes `teach` to learn. */
export const lnNew = (f: number, q: number, teach: number) => Math.log(f * 1e6 + 1e-3) + Math.log(q + 1e-30) - Math.log(effortOf(q, teach))
/** ln of the weight of a card of use f whose recall has fallen by q. */
export const lnCard = (f: number, q: number, delta = DELTA, at = Q_ASK) => Math.log(f * 1e6 + 1e-3) - Math.max(0, at - q) / delta + Math.log(1 + Math.max(0, q - at))

/** The use of reading an item: a kanji's share of the kanji in text; for a part, that of the most written kanji it is in. */
const use = (el: string) => KANJI[el]?.freq ?? Math.max(0, ...(COMP[el]?.usedIn ?? []).map(c => KANJI[c]?.freq ?? 0))

/** What to ask now: a card (seen: true) or the next new item, and which kanji the sibling hook took it from (hook).
 * `of` narrows the choice, the weights unchanged: no new items (fresh: false), or only the cards `card` lets through.
 * A kanji held out after a reversed question (srs.ts, heldOut) is passed over, and the hold gives way rather than the
 * stream going quiet: a held card is asked when it is the learner's only one. */
export function next(s: Store, now: number, tau = s.tau ?? 0, of: { fresh?: boolean; card?: (id: string) => boolean } = {}): { el: string; seen: boolean; hook?: Sib } | undefined {
  // two new items, so a held first pick is replaced by the next rather than asked after all
  const { els, w, hook } = of.fresh === false ? { els: [], w: -Infinity, hook: undefined } : fresh(s, tau, 2)
  const pick = (skipHeld: boolean) => {
    let best = '', top = -Infinity
    for (const c of Object.values(s.cards)) {
      if (of.card && !of.card(c.id)) continue
      if (skipHeld && heldOut(s, c.id)) continue
      // the noise changes with every answer, or the same card would be favoured for good
      const q = 1 - held(c, now, s.care)
      if (q < Q_MIN) continue
      const v = lnCard(use(c.id), q) - SPACING * Math.log(1 + missedFor(c) / Math.max(1, now - c.m.t)) + tau * gumbel(c.id, (s.seed ?? 0) + c.reps + 1)
      if (v > top) { top = v; best = c.id }
    }
    return { best, top }
  }
  let { best, top } = pick(true)
  if (!best) ({ best, top } = pick(false))  // the hold gives way when nothing else is left to ask
  if (best && (top > w || !els.length)) return { el: best, seen: true }
  const el = els.find(e => !heldOut(s, e)) ?? els[0]
  return el ? { el, seen: false, hook } : undefined
}

/** The next few items to learn: a kanji, preceded by the parts it needs that are likely new. */
export const upcoming = (s: Store, tau: number, n = 9): string[] => fresh(s, tau, n).els

/** The same, with the weight of the first kanji among them (−∞ when there is nothing left to learn), and the sibling
 * the hook took the first from, when it did. */
function fresh(s: Store, tau: number, n: number): { els: string[]; w: number; hook?: Sib } {
  // the edge the chances are read against: the fitted one, or a draw over its interval while the fit is loose
  const m = assumed(s), t = temp(s), l = lam(s), seed = s.seed ?? 0, cn = zhEdge(s)
  // which characters the stream may ask about (lang.ts): the ones of the script asked, gathered once rather than
  // asked of every kanji in the loop below
  const script = lang() === 'both' ? null : new Set(Object.keys(KANJI).filter(ch => inScript(ch)))
  const seen = new Set(Object.keys(s.cards))
  const shapes = new Set<string>()
  seen.forEach(id => KANJI[id] ? walk(KANJI[id].tree, shapes) : shapes.add(id))
  const known = (el: string) => shapes.has(el) || pMean(el, m, t, l, cn) >= 0.5
  const out: string[] = []
  let first = -Infinity, hook: Sib | undefined
  // the hook fires once, on the first pick, at 0.4 τ of the time; nothing else about the queue moves
  const gate = tau > 0 && draw(seed, s.answers?.length ?? 0) < SIBLING * tau
  while (out.length < n) {
    let best = '', top = -Infinity
    for (const [ch, k] of Object.entries(KANJI)) {
      if (seen.has(ch)) continue
      if (script && !script.has(ch)) continue  // Japanese only: no character without a Japanese word (lang.ts)
      // nothing is left out for being likely known: its weight has the chance that it is not, so an N2 learner is
      // asked about 時 after all that is less sure, and whoever knows every kanji is still asked, the least sure first.
      // Leaving out what was over 90% likely left nothing to ask after two right answers at N1, or 57 from none
      // the chance it is known joins the two priors: a kanji the Chinese level covers is not new to be learned
      const p = pMean(ch, m, t, l, cn)
      const w = lnNew(k.freq, 1 - p, cost(k.tree, known) ** ALPHA) + (sisterKnown(s, ch) ? SISTER : 0) + (tau + JITTER) * gumbel(ch, seed)
      if (w > top) { top = w; best = ch }
    }
    if (!best) break
    if (!out.length) {
      first = top
      // a sibling of a kanji known well comes instead, when the draw lets it and there is one
      if (gate) { const sib = sibling(s, seen, shapes, known, tau); if (sib) { best = sib.ch; hook = sib } }
    }
    const parts = new Set<string>()
    walk(KANJI[best].tree, parts)
    // a part that is not a kanji gets its own card only for beginners, and only if it recurs: 卜 (上 外 占 …)
    const need = [...parts].filter(el => el !== best && POS.has(el) && !seen.has(el) && !known(el) && (KANJI[el] || (m <= BEGINNER && (COMP[el]?.usedIn.length ?? 0) >= 2)))
      .sort((a, b) => POS.get(a)! - POS.get(b)!)
    for (const el of [...need, best]) { out.push(el); seen.add(el) }
    walk(KANJI[best].tree, shapes)
  }
  return { els: out.slice(0, n), w: first, ...(hook && { hook }) }
}

export const MUS = Array.from({ length: 241 }, (_, i) => -1600 + 20 * i)
export const TS = [50, 70, 100, 150, 230, 340, 500, 700]  // wider would let a few careless answers blur everything
/** A quiz answered right without knowing the kanji: a guess among 4 meanings, then among 4 readings; and a slip. */
export const GUESS = 1 / 16, SLIP = 0.03
/** How wide the level picked on the first screen is taken to be, in kanji of difficulty: the prior of the first
 * answers. Narrow, it takes the picked level as near certain and one surprising answer moves the edge hardly, widening
 * the interval instead; wider, a surprise can move the level itself. */
export const PRIOR = 400
/** How far one edge runs ahead of the other before any answer says: a lead of n kanji is exp(−n / LEAD) as likely as none. */
export const LEAD = 300

/** ln(e^a + e^b). */
const lse = (a: number, b: number) => a === -Infinity ? b : b === -Infinity ? a : Math.max(a, b) + Math.log1p(Math.exp(-Math.abs(a - b)))

/** Posterior over λ, T and the two edges, of meaning and of reading, given the answers: λ the most probable mix, T its
 * posterior mean (geometric), mu that of the lower edge (the kanji known in both), mus the two edges: the lower one at
 * mu, the other ahead of it by the mean lead, so that nothing is ahead when no answer says which is.
 *
 * Exact on the grid, in a time linear in it. An answer about the meaning says where μ_m is, one about the reading where
 * μ_r is; one saved before the two were told apart (both right or not) says where the lower edge is, as it did then:
 * with such answers alone the fit is the one it was. The prior is on the lower edge (the level picked, give or take
 * 400) and on the lead, so the weight of a pair of edges is a product of a term in the lower and a term in the upper,
 * and the sums over pairs are running sums.
 *
 * cn is the Chinese edge in the Chinese order's ranks, undefined when no Chinese level is picked. An answer is
 * weighted by how much the Chinese prior does not explain it (w = 1 − p_cn): an answer about a kanji the Chinese
 * level covers is evidence of the Chinese knowledge, and says little of the Japanese edge, so the Japanese estimate
 * is not inflated by what the other language already gives.
 */
export function posterior(start: { mu: number; T: number }, answers: Answer[], cn?: number): { mu: number; T: number; sd: number; lam: number; mus: Record<Aspect, number> } {
  const n = MUS.length, k = (MUS[1] - MUS[0]) / LEAD
  const pcn = answers.map(([ch]) => cn === undefined ? 0 : pCn(ch, cn))
  // the prior of the lower edge, whatever the grid leaves of leads above it: ln of exp(−k d) summed over the leads d ≥ 0 of one edge and d > 0 of the other
  const room = MUS.map((_, i) => Math.log(2 * (1 - Math.exp(-k * (n - i))) / (1 - Math.exp(-k)) - 1))
  const fits = LAMBDAS.map(l => {
    const es = answers.map(([ch]) => levelOf(ch, l))
    return TS.map(t => {
      // ln of what says where the lower edge is (lo), the meaning's (m) and the reading's (r), at each μ of the grid
      const lo = MUS.map((x, i) => -(((x - start.mu) / PRIOR) ** 2) / 2 - room[i]), m = MUS.map(() => 0), r = MUS.map(() => 0)
      answers.forEach(([, a, b], q) => MUS.forEach((x, i) => {
        const p = Phi((x - es[q]) / t), w = 1 - pcn[q]
        if (b === undefined) { const right = p * (1 - SLIP - GUESS) + GUESS; lo[i] += w * Math.log(a ? right : 1 - right); return }
        const right = p * (1 - SLIP / 2 - Math.sqrt(GUESS)) + Math.sqrt(GUESS), wrong = Math.log(1 - right), ok = Math.log(right)
        m[i] += w * (a ? ok : wrong)
        r[i] += w * (b ? ok : wrong)
      }))
      // the lower edge at i: the meaning's, with the reading's at i or above (A), or the reading's, the meaning's above (B)
      const A = MUS.map(() => 0), B = MUS.map(() => 0), M = MUS.map(() => 0), R = MUS.map(() => 0)
      let above = -Infinity, over = -Infinity  // the reading at i or above; the meaning above i
      for (let i = n - 1; i >= 0; i--) {
        above = lse(above, r[i] - k * i)
        A[i] = lo[i] + m[i] + k * i + above
        B[i] = lo[i] + r[i] + k * i + over
        over = lse(over, m[i] - k * i)
      }
      // each edge at i: as the lower one, or above a lower one (the meaning strictly above, the reading at or above)
      let under = -Infinity, upto = -Infinity, z = -Infinity
      for (let i = 0; i < n; i++) {
        upto = lse(upto, lo[i] + m[i] + k * i)
        M[i] = lse(A[i], m[i] - k * i + under)
        R[i] = lse(B[i], r[i] - k * i + upto)
        under = lse(under, lo[i] + r[i] + k * i)
        z = lse(z, lse(A[i], B[i]))
      }
      const mean = (ln: (i: number) => number) => MUS.reduce((a, x, i) => a + x * Math.exp(ln(i) - z), 0)
      const mean2 = (ln: (i: number) => number) => MUS.reduce((a, x, i) => a + x * x * Math.exp(ln(i) - z), 0)
      // the edge and its own second moment, so the spread of the level comes out whole: over the grid within a cell,
      // and across the cells too (the law of total variance, below)
      const edge = (i: number) => lse(A[i], B[i])
      return { t, z: z - (Math.log(t / start.T) / Math.log(2)) ** 2 / 2, lo: mean(edge), lo2: mean2(edge), m: mean(i => M[i]), r: mean(i => R[i]) }
    })
  })
  const top = Math.max(...fits.flat().map(c => c.z))
  const by = fits.map(cells => {
    let w = 0, lo = 0, lo2 = 0, lead = 0, lt = 0
    for (const c of cells) { const q = Math.exp(c.z - top); w += q; lo += q * c.lo; lo2 += q * c.lo2; lead += q * (c.m - c.r); lt += q * Math.log(c.t) }
    // the spread of the level, in kanji: its own second moment about its mean, over the grid and across the cells
    const m = lo / w
    return { w, mu: m, sd: Math.sqrt(Math.max(0, lo2 / w - m * m)), lead: lead / w, T: Math.exp(lt / w) }
  })
  const a = by.reduce((b, f, i) => f.w > by[b].w ? i : b, 0), { mu, T, sd } = by[a]
  const lead = Math.abs(by[a].lead) < 1e-6 ? 0 : by[a].lead  // none, where it is the rounding of sums that are equal
  return { mu, T, sd, lam: answers.length ? LAMBDAS[a] : LAMBDA, mus: { m: mu + Math.max(0, lead), r: mu + Math.max(0, -lead) } }
}

export const start = (s: Store) => s.start ?? { mu: BEGINNER, T }

/** Pick a starting level: the prior moves, and the answers so far are read against it. */
export const startAt = (s: Store, l: { mu: number; T: number }): Store => {
  // a list is blurrier than a person who passed it (N2: T = 412), so start sharper and let answers widen it
  const st = { mu: l.mu, T: Math.min(l.T, 200) }
  if (!s.answers?.length) return { ...s, start: st, ...st, lam: undefined, mus: undefined, sd: undefined }
  return { ...s, start: st, ...fitAll({ ...s, start: st }, s.answers) }
}

/** The Chinese edge fitted to the answers: a grid over the ranks of the Chinese order, a prior at the level picked
 * (give or take ZPRIOR characters of the order), and each answer's likelihood as the joint chance the meaning was
 * known — in Chinese or in Japanese — so an answer that contradicts what the Japanese estimate says moves the
 * frontier as much as one that agrees, and neither language is credited twice for the same character. */
export const ZPRIOR = 400
export const ZC = Array.from({ length: Math.ceil(ZORD.length / 20) + 1 }, (_, i) => i * 20)  // ranks, in steps of 20
export function zFit(zh: number, answers: Answer[], jpm: number): number {
  const at = zStart(zh)
  const lo = ZC.map(x => -(((x - at) / ZPRIOR) ** 2) / 2)
  answers.forEach(([ch, a], q) => ZC.forEach((x, i) => {
    const right = pMean(ch, jpm, T, LAMBDA, x) * (1 - SLIP / 2 - Math.sqrt(GUESS)) + Math.sqrt(GUESS)
    lo[i] += Math.log(a ? right : 1 - right)
  }))
  const z = Math.max(...lo)
  let sum = 0, m = 0
  for (let i = 0; i < ZC.length; i++) { const q = Math.exp(lo[i] - z); sum += q; m += q * ZC[i] }
  return m / sum
}

/** Both edges fitted to the answers: the Japanese one over its grid, the Chinese one over the ranks of the Chinese
 * order. Each is weighted by how much the other's prior does not explain the answers, so neither is credited twice
 * for what the other language already knows, and the two priors are fitted against each other's starting estimate,
 * not iterated.
 *
 * Every answer fits both, whichever script it was asked in (lang.ts): a right answer on a character the Chinese
 * frontier covers is second-hand evidence of Chinese knowledge too, so a learner who has turned Chinese off still
 * moves its edge, and the Japanese edge moves from Mandarin answers the same way. */
export function fitAll(s: Store, answers: Answer[]): Pick<Store, 'mu' | 'T' | 'lam' | 'mus' | 'sd' | 'zm'> {
  const cn = zhEdge(s)
  const jp = posterior(start(s), answers, cn)
  return { ...jp, zm: zFit(s.zh ?? 0, answers, jp.mus.m) }
}

/** After a kanji's first quiz, its meaning right or not, its reading right or not: the new posterior, of both
 * languages. */
export function update(s: Store, el: string, meaning: boolean, reading = meaning): Pick<Store, 'mu' | 'T' | 'lam' | 'mus' | 'sd' | 'zm' | 'answers'> {
  const answers: Answer[] = [...(s.answers ?? []), [el, meaning ? 1 : 0, reading ? 1 : 0]]
  return { ...fitAll(s, answers), answers }
}

/** The spreads of an interval, as at 95%. */
export const Z = 1.96
/** How far the queue's own edge may be drawn from the fitted one, in kanji: a wide interval is no licence to ask
 * about anything. */
export const EXPL = 200
/** How sure the level is: the posterior spread of the edge, in kanji. Two answers leave it wide (hundreds), eighty
 * narrow it (tens). */
export const spread = (s: Store) => s.sd ?? posterior(start(s), s.answers ?? [], zhEdge(s)).sd
/** The level as an interval: the fitted edge, Z spreads either side, and how many answers it rests on. */
export const interval = (s: Store) => { const sd = spread(s), m = mu(s); return { mu: m, sd, lo: m - Z * sd, hi: m + Z * sd, n: (s.answers ?? []).length } }
/** The uncertainty of what is known of text, as a share: the level's spread carried through each kanji's chance of
 * being known, the slope of the edge over its blur. Cards are left out: a card's recall is its own. */
export const reachSd = (s: Store, byUse = true) => {
  const sd = spread(s), t = temp(s), l = lam(s), m = mu(s)
  let d = 0
  for (const [ch, k] of Object.entries(KANJI)) {
    if (s.cards[ch]) continue
    const z = (m - levelOf(ch, l)) / t
    d += (byUse ? k.freq ?? 0 : 1) * Math.exp(-z * z / 2) / (Math.sqrt(2 * Math.PI) * t)
  }
  return d * sd
}
/** The edge the queue assumes for its chances: the fitted one moved by a draw over the level's interval, below it and
 * above it alike, and capped at EXPL. With no answer yet there is no move, so the first question is the frontier the
 * list picked; as answers come in the interval narrows and the draw settles on the fit. The draw is keyed on the seed
 * and the number of answers, so the same state gives the same aim. */
export const assumed = (s: Store) => {
  const n = (s.answers ?? []).length
  if (!n) return mu(s)
  return mu(s) + (draw(s.seed ?? 0, n) * 2 - 1) * Math.min(Z * spread(s), EXPL)
}

/** How an item stands with this learner, by its meaning or its reading (of), or by the weaker of the two. With a card:
 * learning or known. Without one: assumed, if the level fitted to their answers makes it more likely known than not,
 * else new. Someone who starts at N2 is asked about a kanji near their edge long before 日;
 * until then both are assumed, not new. */
export type Standing = Status | 'assumed'
export const standing = (s: Store, el: string, of?: Aspect): Standing => s.cards[el] ? status(s, el, of) : pOf(s, el, of) > 0.5 ? 'assumed' : 'new'

/** The same as the class names of a tile: how the meaning stands, and how the reading does (r-) where it stands otherwise. */
export const marks = (s: Store, el: string): string => {
  const m = standing(s, el, 'm'), r = standing(s, el, 'r')
  return m === r ? m : `${m} r-${r}`
}

/** Share of the kanji in text the learner knows now, by meaning and by reading: each card by its chances of recall, the
 * rest by the chance it was known before. */
export const reach = (s: Store, now = Date.now()) => known(s, now, true)

/** How many kanji the learner knows now, by meaning and by reading, counted the same way: each card by its chances of
 * recall, the rest by the chance it was known before. The reading is of each language apart: the Japanese one by the
 * Japanese frontier (its card's memory of the reading, if it has one), the Mandarin one by the Chinese frontier and
 * its card's memory of the pinyin (Card.z) — a character no Chinese word uses is not read in Mandarin at all. byUse:
 * each kanji as often as it is written, so a share of text. */
export const known = (s: Store, now = Date.now(), byUse = false) => {
  let meaning = 0, readingJp = 0, readingZh = 0
  for (const [ch, k] of Object.entries(KANJI)) {
    const c = s.cards[ch], w = byUse ? k.freq : 1
    meaning += w * (c ? recall(c.m, now) : pOf(s, ch, 'm'))
    readingJp += w * (c ? recall(c.r ?? c.m, now) : pOf(s, ch, 'r'))
    readingZh += w * (c && c.z ? recall(c.z, now) : pZh(s, ch))
  }
  return { meaning, readingJp, readingZh }
}
