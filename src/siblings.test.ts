import { describe, expect, it } from 'vitest'
import { KANJI, lookalikes } from './data'
import { confusions, looksLike } from './siblings'
import { meaningOptions, readingOptions } from './Quiz'

describe('siblings', () => {
  it('a kanji with the same parts but one is a look-alike, said with the part the other has instead', () => {
    const alike = confusions('待').filter(x => x.kind === 'alike')
    console.log('待', alike.map(x => `${x.ch} has ${x.via} where 待 has another`).join('  '))
    expect(alike.map(x => x.ch)).toContain('持')
    expect(alike.find(x => x.ch === '持')!.via).toBe('扌')  // 待 has 彳, 持 has 扌, both beside 寺
    expect(alike).toHaveLength(5)  // 時 持 特 等 侍, the most used first
  })
  it('the sisters of a kanji sound alike through the part marked phonetic', () => {
    const sisters = confusions('清').filter(x => x.kind === 'sister')
    console.log('清', sisters.map(x => `${x.ch} ${x.via}`).join('  '))
    expect(sisters.map(x => x.ch)).toEqual(expect.arrayContaining(['情', '晴']))
    expect(sisters.every(x => x.via === 'セイ')).toBe(true)
    expect(sisters).toHaveLength(5)
  })
  it('a kanji with no part in common and no phonetic hint has nothing to be confused with', () => {
    expect(confusions('土')).toEqual([])
  })
  it('every confusion is a kanji the app can ask about, never the kanji itself', () => {
    const bad = Object.keys(KANJI).filter(ch => !confusions(ch).every(x => !!KANJI[x.ch] && x.ch !== ch))
    expect(bad).toEqual([])
  })
  it('a question offers confusions of the kanji asked as its wrong answers', () => {
    // 待 and its confusions 時 持 特 等 侍: how often one comes among the four
    const conf = new Set(confusions('待').map(x => x.ch))
    let seen = 0
    for (let i = 0; i < 200; i++) if (meaningOptions('待').concat(readingOptions('待')).some(c => conf.has(c))) seen++
    console.log('confusions among the offered, of 200 questions', seen)
    expect(seen).toBeGreaterThan(150)  // every question offered one
  })
  it('kanji that look alike without sharing a part are listed for each other', () => {
    // 万 is 方 without the stroke on top: neither is the other with a part changed, so the part rule finds nothing
    expect(lookalikes('方')).toEqual([])
    expect(looksLike('方')).toEqual(['万'])
    expect(looksLike('万')).toEqual(['方'])
    expect(looksLike('人')).toEqual([])
  })
})
