import { useEffect, useMemo, useState } from 'react'
import { KANJI, kunWord } from './data'
import { HANZI } from './hanzi'
import { answer, answerZh, weakerReading, weakest } from './srs'
import { Card, Glyph } from './Card'
import { KunQuiz, Quiz, type Result } from './Quiz'
import { WordQuiz, ZhWordQuiz } from './WordQuiz'
import { lang } from './lang'
import { reviewWord, reviewWordZh } from './words'
import { track } from './track'
import type { Item } from './Learn'
import { SentenceQuiz, pickLine } from './Sentence'
import { asks } from './words'

/** A card again. A kanji whose memory has reached a day is asked through one of its words, typed (words.ts; byWord,
 * unless words are turned off): that is the word's own screen to the end, a word having two kanji or more and so no
 * one card to end on. A kanji with a shorter memory is asked by itself, meaning among four then reading among four.
 * Either way the meaning and the reading are answered for apart, each moving its own memory. A part is shown and graded
 * by the learner. A kanji answered, a part shown: its card, whole, as when it was new. */
export function Review({ id, byWord, store, open, autoSpeak, done }: Item & { id: string; byWord: boolean }) {
  const k = KANJI[id]
  // the weaker reading is the one asked: the Japanese one through a word or by itself, the Mandarin one by itself
  // (Review.tsx). Japanese only asks the Japanese, Chinese only the Mandarin, and both the weaker of the two (lang.ts)
  const which = useMemo(() => {
    const c = store.cards[id], l = lang()
    if (!c || !k) return 'r'
    if (l === 'zh') return HANZI[id]?.py.length ? 'z' : 'r'
    if (l === 'jp') return 'r'
    return !c.z && HANZI[id]?.py.length ? 'z' : weakerReading(c, Date.now())
  }, [id])
  const word = useMemo(() => byWord && which === 'r' ? reviewWord(store, id) : undefined, [id, byWord])
  const zword = useMemo(() => byWord && which === 'z' ? reviewWordZh(store, id) : undefined, [id, byWord])
  const [res, setRes] = useState<Result | null>(null)
  const [shown, setShown] = useState(false)
  // a kanji with a course line that fits: the line first; right, it counts as the meaning and reading both; a miss
  // leads to the kanji's own question, whose answer counts instead. Every other review, and every review where no
  // word would be asked (task 23), so a sentence stands where a word would have stood rather than leaving the kanji's
  // own question
  const line = useMemo(() => k && asks(store, 'sentences') && (store.cards[id]?.reps ?? 0) % 2 === 1 ? pickLine(store, id) : null, [id])
  const [lineDone, setLineDone] = useState(false)
  // the kanji read inside one of its own words, differently from the reading its card leads with (data.ts, kunWord):
  // asked before the card, once a review, and moving no memory of its own — the answer is logged
  const kun = useMemo(() => (k && lang() !== 'zh' ? kunWord(id) : undefined), [id])
  const [kunDone, setKunDone] = useState(false)
  const passed = !!res?.meaning && (res.mandarin === undefined ? !!res.reading : !!res.mandarin)
  /** A part has a meaning only: one answer. */
  const grade = (meaning: boolean, reading: boolean | null = meaning) => { if (!k) track('grade', { el: id, ok: meaning }); done(answer(store, id, meaning, reading, Date.now()), res?.rev) }
  const next = () => {
    if (res?.mandarin === undefined) return grade(!!res?.meaning, !!res?.reading)
    const now = Date.now()
    done(answerZh(answer(store, id, !!res.meaning, null, now), id, !!res.mandarin, now), res.rev)
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (word || zword || e.repeat) return  // typed: the word's own form takes the keys
      if (k) { if (res && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); next() } return }
      if (!shown && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); setShown(true) }
      else if (shown && (e.key === '1' || e.key === 'ArrowLeft')) grade(false)
      else if (shown && (e.key === '2' || e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); grade(true) }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })
  const card = store.cards[id]
  if (line && !lineDone) return <div className="review"><SentenceQuiz id={line} el={id} store={store} onDone={ok => { track('sentence', { el: id, line, ok }); ok ? grade(true, true) : setLineDone(true) }} /></div>
  if (k && zword) return <div className="review"><ZhWordQuiz el={id} w={zword} card={card} open={open} autoSpeak={autoSpeak} onDone={(m, r) => { const now = Date.now(); done(answerZh(answer(store, id, m, null, now), id, r, now)) }} /></div>
  if (k && word) return <div className="review"><WordQuiz el={id} w={word} card={card} open={open} autoSpeak={autoSpeak} onDone={grade} /></div>
  if (k && !res) return <div className="review"><Quiz el={id} unknown="forgot" zh={which === 'z'} jp={which === 'r'} onDone={r => { track('quiz', { in: 'review', el: id, ...r, card, p: weakest(card, Date.now()) }); setRes(r) }} /></div>
  if (k && res && kun && !kunDone) return <div className="review"><KunQuiz el={id} onDone={ok => { track('kun', { el: id, word: kun.w.w, r: kun.r, ok, in: 'review' }); setKunDone(true) }} /></div>
  if (!k && !shown) return (
    <div className="review">
      <div className="prompt"><Glyph el={id} /></div>
      <button className="next" onClick={() => setShown(true)}>show <span className="key">space</span></button>
    </div>
  )
  return (
    <>
      {/* the button is in the first row above the card, the place a new kanji's next button is in (Learn, Fresh): the
          same spot whatever the kanji and the screen, and never below the fold on a phone */}
      <div className="actions top">
        {k ? <button className={'next ' + (passed ? 'good' : 'bad')} onClick={next}>next <span className="key">↵</span></button> : <>
          <button className="next bad" onClick={() => grade(false)}>again <span className="key">1</span></button>
          <button className="next good" onClick={() => grade(true)}>knew it <span className="key">2</span></button>
        </>}
      </div>
      {/* the question just asked was the Mandarin one, so the card says the Mandarin (出 chū), not でる */}
      <div className="revealed"><Card el={id} store={store} open={open} autoSpeak={autoSpeak} got={res ?? undefined} say={which === 'z' ? 'zh' : undefined} /></div>
    </>
  )
}
