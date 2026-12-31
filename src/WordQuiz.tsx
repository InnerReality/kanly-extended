import { useEffect, useMemo, useRef, useState } from 'react'
import type { Word } from './data'
import type { Card as SrsCard } from './srs'
import { isKanji } from './data'
import { speak } from './speech'
import { track } from './track'
import { entries, glosses, meant, readAs } from './words'
import { CARD_OF, HANZI, speakZh, type ZhWord } from './hanzi'
import { readsPinyin } from './pinyin'
import { scriptNow } from './prefs'
import type { Open } from './Card'

/** The word stands as large as the room allows. The size style.css gives it — a share of the screen over its
 * characters (.prompt.word) — is measured against the room it has and shrunk when the glyphs run wider than that
 * share: a phone's CJK face can set a character wider than its allotment, and a long word would then run off the
 * screen (the four kanji of "golf ball", task 36). Measured rather than guessed, so any face fits; the share is
 * kept when it fits, and only a word too wide is pulled in. */
function useFitWord(text: string) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => {
      el.style.fontSize = ''                       // back to the share the CSS allows
      const base = parseFloat(getComputedStyle(el).fontSize)
      const word = el.scrollWidth
      const room = el.parentElement?.clientWidth ?? 0
      if (room > 0 && word > room) el.style.fontSize = `${(base * room / word).toFixed(2)}px`
    }
    fit()
    document.fonts?.ready.then(fit).catch(() => {})   // the face may load after the first measure
    const ro = new ResizeObserver(fit)
    if (el.parentElement) ro.observe(el.parentElement)
    return () => ro.disconnect()
  }, [text])
  return ref
}

/** The characters of a word, each one its own clickable unit (task 34): the word looks like a word — one ruby, its
 * reading over it — but clicks like kanji, each character opening its own card, the way About.tsx's Kanji does.
 * `say` is the language the card says the character in when opened from this word: the Mandarin of a Chinese word's
 * kanji, the Japanese of a Japanese one (task 34, issue 2). A kanji written in its simplified form stands on the card
 * of its traditional form (CARD_OF, hanzi.ts); 々 stands for the kanji before it. Kana, and a character with no card
 * of its own, stay plain. */
function Chars({ text, open, say }: { text: string; open?: Open; say?: 'jp' | 'zh' }) {
  let last = ''
  return [...text].map((c, i) => {
    const el = c === '々' ? last : c
    if (c !== '々') last = c
    return open && /[㐀-鿿々]/.test(c) && (isKanji(el) || CARD_OF.has(el))
      ? <button key={i} type="button" className="to" onClick={() => open(CARD_OF.get(el) ?? el, undefined, say)}>{c}</button>
      : <span key={i}>{c}</span>
  })
}

/** The Chinese word of a Japanese one, where the Chinese dictionary has it: the same word written the same, or the
 * Japanese word standing among a kanji's Chinese words. It is shown beside the Japanese word in the answer (task 33),
 * the way the Japanese word stands beside the Chinese one there. */
function zhOf(el: string, w: string) {
  const x = (HANZI[el]?.zw ?? []).find(x => x.jp === w || x.t === w)
  return x && x.t !== w ? x : undefined
}

/** A word in kanji; its reading (kana or romaji) and its meaning are typed, then checked: each field turns green or
 * red where it stands and moves the kanji's memory of that (srs.ts), and the word as its card has it appears below. The screen stays the word's: a word has two
 * kanji or more and so no one card to go to; each kanji in the word below shows what it is there under a mouse and
 * opens its card when clicked. A meaning marked wrong can be overruled, in the field itself (a synonym the gloss does
 * not list). "Not sure" (0) fills the fields with the word as its card has it, says it aloud, and goes on as a miss.
 * Enter moves from the reading to the meaning, checks, then goes on.
 *
 * The answer is shown in the template the Mandarin word's answer uses (task 33), so the two look the same: the word
 * as it stands with its reading over it, the Chinese word of it beside where there is one, and the gloss with what
 * the word literally means. Every kanji of either word opens its own card. */
export function WordQuiz({ el, w, card, open, autoSpeak, onDone }: { el: string; w: Word; card: SrsCard; open: Open; autoSpeak: boolean; onDone: (meaning: boolean, reading: boolean) => void }) {
  const fitRef = useFitWord(w.w)
  const [reading, setReading] = useState('')
  const [meaning, setMeaning] = useState('')
  const [res, setRes] = useState<{ w: Word; reading: boolean; meaning: boolean; unsure?: boolean } | null>(null)
  const meaningRef = useRef<HTMLInputElement>(null)
  const t0 = useRef(Date.now())
  const passed = !!res && res.reading && res.meaning

  /** Not sure: the word stands in the fields as its card has it, heard aloud, and goes on as a miss — the kanji's
   * memory is moved by that, as in the pronunciation quizzes, and nothing of it is marked right or wrong. */
  const unsure = () => {
    if (res) return
    const shown = entries(el, w)[0] ?? w
    setReading(shown.r); setMeaning(shown.g)
    track('quiz', { in: 'review', el, word: w.w, unsure: true, card })
    setRes({ w: shown, reading: false, meaning: false, unsure: true })
    if (autoSpeak) speak(shown.r)
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }
  useEffect(() => {
    if (res) return
    const key = (e: KeyboardEvent) => { if (!e.repeat && e.key === '0' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) unsure() }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })

  const check = () => {
    const ws = entries(el, w)
    const hit = readAs(reading, ws)  // 紅葉 is こうよう and もみじ: the one typed is the one whose meaning is asked
    const shown = hit ?? w
    const r = { w: shown, reading: !!hit, meaning: meant(meaning, ...glosses(shown)) }
    track('quiz', { in: 'review', el, word: w.w, typed: [reading, meaning], reading: r.reading, meaning: r.meaning, ms: [Date.now() - t0.current], card })
    setRes(r)
    if (autoSpeak) speak(shown.r)
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()  // a phone's keyboard goes, the answer shows
  }
  const overrule = () => { track('overrule', { el, word: w.w, typed: meaning }); setRes(r => r && { ...r, meaning: true }) }
  useEffect(() => {
    if (!res) return
    // Enter goes on: pressed anew (a held key would run through the cards to come), and not on a button, which it
    // presses (my meaning was right), nor under a card opened from the word
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || (e.target as Element).closest?.('button, a, .peek') || document.querySelector('.peek')) return
      e.preventDefault()
      onDone(res.meaning, res.reading)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })

  const field = (ok: boolean | undefined) => 'field' + (ok === undefined ? '' : ok ? ' right' : ' wrong')
  const mark = (ok: boolean | undefined) => res?.unsure ? undefined : ok
  return (
    <form className={'quiz word-quiz' + (res ? ' answered' : '')} onSubmit={e => { e.preventDefault(); if (!res) check() }}>
      <div className="prompt word" ref={fitRef} style={{ '--n': [...w.w].length } as React.CSSProperties}>{w.w}</div>
      <p className="sub">How is it read, and what does it mean?</p>
      <div className="choices">
        {/* in kana or romaji; kanji (an input method's conversion) is not a reading, and the browser says so */}
        <input className={field(mark(res?.reading))} value={reading} onChange={e => setReading(e.target.value)} readOnly={!!res} autoFocus
          placeholder="reading: kana or romaji" aria-label="reading, in kana or romaji" pattern="[^一-鿿]*" title="in kana or romaji, not kanji"
          lang="ja" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="next"
          onKeyDown={e => { if (e.key === 'Enter' && !res && !e.nativeEvent.isComposing) { e.preventDefault(); if (!e.repeat) meaningRef.current?.focus() } }} />
        <div className="ans">
          <input ref={meaningRef} className={field(mark(res?.meaning))} value={meaning} onChange={e => setMeaning(e.target.value)} readOnly={!!res}
            placeholder="meaning" aria-label="meaning, in English" autoCapitalize="none" autoComplete="off" enterKeyHint="done"
            onKeyDown={e => { if (e.key === 'Enter' && e.repeat) e.preventDefault() }} />
          {res && !res.meaning && meaning.trim() && <button className="overrule" type="button" onClick={overrule} aria-label="my meaning was right">I was right</button>}
        </div>
      </div>
      {/* no kanji of it marked: on a card the red one is the card's own, and here there is no card. The template the
          Mandarin answer uses, so the two look the same (task 33) */}
      {res && <ul className="pairs asked">
        <li className="phead"><span>Japanese</span><span>Chinese</span><span /></li>
        <li>
          {/* the word looks like a word but clicks like kanji (task 34): each kanji opens its own card, and its
              reading says the whole word when clicked */}
          <span className="pw">
            {res.w.furigana.map(([part, r], i) => r
              ? <ruby key={i}><Chars text={part} open={open} /><rt className="say" title={`say ${res.w.w}`} onClick={() => speak(res.w.r)}>{r}</rt></ruby>
              : <span key={i}>{part}</span>)}
          </span>
          {(() => { const x = zhOf(el, res.w.w); return x
            ? <span className="pw zh">
              <ruby><Chars text={x.t} open={open} say="zh" /><rt className="say" title={`say ${x.t}`} onClick={() => speakZh(x.t)}>{x.p}</rt></ruby></span>
            : <span className="pnone" /> })()}
          <span className="wg">{res.w.g}{res.w.lit && <span className="tag">{res.w.lit}</span>}</span>
        </li>
      </ul>}
      <div className="grade">
        {!res ? <>
          <button className="next" type="submit">check <span className="key">↵</span></button>
          <button className="next quiet" type="button" onClick={unsure}>not sure <span className="key">0</span></button>
        </>
          : <button className={'next ' + (passed ? 'good' : 'bad')} type="button" onClick={() => onDone(res.meaning, res.reading)}>next <span className="key">↵</span></button>}
      </div>
    </form>
  )
}

/** The same for the Mandarin reading: a Chinese word in traditional characters; its pinyin (tone marks, tone numbers or
 * none) and its meaning are typed, then checked. The pinyin moves the character's Mandarin memory, the meaning its
 * meaning one. Below, the word with its pinyin, its simplified form, and the Japanese word written the same where there is one.
 * Every kanji of the word, and of the Japanese word beside it, opens its own card when clicked (task 32): a kanji
 * inside a word stands on its own and its description is reached from here. */
export function ZhWordQuiz({ el, w, card, open, autoSpeak, onDone }: { el: string; w: ZhWord; card: SrsCard; open: Open; autoSpeak: boolean; onDone: (meaning: boolean, reading: boolean) => void }) {
  const [reading, setReading] = useState('')
  const [meaning, setMeaning] = useState('')
  const [res, setRes] = useState<{ reading: boolean; tones: boolean; meaning: boolean; unsure?: boolean } | null>(null)
  const meaningRef = useRef<HTMLInputElement>(null)
  const t0 = useRef(Date.now())
  const passed = !!res && res.reading && res.meaning
  const same = (HANZI[el]?.zw ?? []).filter(x => x.t === w.t)  // 女人 nǚrén and nǚren: either is right
  // the script this question stands in (task 35): traditional, simplified, or each word at random
  const script = useMemo(() => scriptNow(), [w.t])
  const asked = script === 'simpl' ? w.s : w.t
  const fitRef = useFitWord(asked)
  /** Not sure: the word stands in the fields as its card has it, its pinyin and gloss, and heard aloud; it goes on as
   * a miss, and nothing of it is marked right or wrong. */
  const unsure = () => {
    if (res) return
    const x = same[0]
    if (!x) return onDone(false, false)
    setReading(x.p); setMeaning(x.g)
    track('quiz', { in: 'review', el, word: w.t, zh: true, unsure: true, card })
    setRes({ reading: false, tones: false, meaning: false, unsure: true })
    if (autoSpeak) speakZh(x.t)
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }
  useEffect(() => {
    if (res) return
    const key = (e: KeyboardEvent) => { if (!e.repeat && e.key === '0' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) unsure() }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })
  const check = () => {
    const hits = same.map(x => ({ x, r: readsPinyin(reading, x.p) }))
    const hit = hits.find(h => h.r.ok)
    const r = { reading: !!hit, tones: !!hit?.r.tones, meaning: meant(meaning, ...same.map(x => x.g)) }
    track('quiz', { in: 'review', el, word: w.t, zh: true, typed: [reading, meaning], reading: r.reading, meaning: r.meaning, ms: [Date.now() - t0.current], card })
    setRes(r)
    if (autoSpeak) speakZh(w.t)
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }
  const overrule = () => { track('overrule', { el, word: w.t, typed: meaning }); setRes(r => r && { ...r, meaning: true }) }
  useEffect(() => {
    if (!res) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || (e.target as Element).closest?.('button, a, .peek') || document.querySelector('.peek')) return
      e.preventDefault()
      onDone(res.meaning, res.reading)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })
  const field = (ok: boolean | undefined) => 'field' + (ok === undefined ? '' : ok ? ' right' : ' wrong')
  const mark = (ok: boolean | undefined) => res?.unsure ? undefined : ok
  return (
    <form className={'quiz word-quiz' + (res ? ' answered' : '')} onSubmit={e => { e.preventDefault(); if (!res) check() }}>
      <div className="prompt word" ref={fitRef} style={{ '--n': [...asked].length } as React.CSSProperties}>{asked}</div>
      <p className="sub">How is it read in Mandarin, and what does it mean?</p>
      <div className="choices">
        <input className={field(mark(res?.reading))} value={reading} onChange={e => setReading(e.target.value)} readOnly={!!res} autoFocus
          placeholder="pinyin: ni3 hao3, nǐhǎo or ni hao" aria-label="reading, in pinyin" pattern="[^一-鿿]*" title="in pinyin, not characters"
          lang="zh-Latn" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="next"
          onKeyDown={e => { if (e.key === 'Enter' && !res && !e.nativeEvent.isComposing) { e.preventDefault(); if (!e.repeat) meaningRef.current?.focus() } }} />
        <div className="ans">
          <input ref={meaningRef} className={field(mark(res?.meaning))} value={meaning} onChange={e => setMeaning(e.target.value)} readOnly={!!res}
            placeholder="meaning" aria-label="meaning, in English" autoCapitalize="none" autoComplete="off" enterKeyHint="done"
            onKeyDown={e => { if (e.key === 'Enter' && e.repeat) e.preventDefault() }} />
          {res && !res.meaning && meaning.trim() && <button className="overrule" type="button" onClick={overrule} aria-label="my meaning was right">I was right</button>}
        </div>
      </div>
      {res && <ul className="pairs asked">
        <li className="phead"><span>Chinese</span><span>Japanese</span><span /></li>
        {same.map(x => { const form = script === 'simpl' ? x.s : x.t
          return <li key={x.p}>
          {/* each kanji opens its own card in the language asked (task 34): the Chinese word's kanji says the
              Mandarin, its Japanese word beside it says the Japanese; each word's reading says the word. The word
              stands in the script the question asks (task 35), the other form tagged beside it. */}
          <span className="pw zh"><ruby><Chars text={form} open={open} say="zh" /><rt className="say" title={`say ${x.t}`} onClick={() => speakZh(x.t)}>{x.p}</rt></ruby></span>
          {x.jp ? <span className="pw"><ruby><Chars text={x.jp} open={open} /><rt className="say" title={`say ${x.jp}`} onClick={() => speak(x.jr!)}>{x.jr}</rt></ruby></span> : <span className="pnone" />}
          <span className="wg">{x.g}{x.s !== x.t && <span className="tag">{script === 'simpl' ? 'traditional ' + x.t : 'simplified ' + x.s}</span>}{res.reading && !res.tones && <span className="tag diff">tones not typed</span>}</span>
        </li> })}
      </ul>}
      <div className="grade">
        {!res ? <>
          <button className="next" type="submit">check <span className="key">↵</span></button>
          <button className="next quiet" type="button" onClick={unsure}>not sure <span className="key">0</span></button>
        </>
          : <button className={'next ' + (passed ? 'good' : 'bad')} type="button" onClick={() => onDone(res.meaning, res.reading)}>next <span className="key">↵</span></button>}
      </div>
    </form>
  )
}
