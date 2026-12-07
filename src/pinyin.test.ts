import { expect, it } from 'vitest'
import { readsPinyin } from './pinyin'

it('takes pinyin with marks, numbers or no tones, and ü as v or u:', () => {
  expect(readsPinyin('ni3 hao3', 'nǐ hǎo')).toEqual({ ok: true, tones: true })
  expect(readsPinyin('nǐhǎo', 'nǐ hǎo')).toEqual({ ok: true, tones: true })
  expect(readsPinyin('ni hao', 'nǐ hǎo')).toEqual({ ok: true, tones: false })
  expect(readsPinyin('ni2 hao3', 'nǐ hǎo').ok).toBe(false)
  expect(readsPinyin('ren2men', 'rén men').ok).toBe(true)
  expect(readsPinyin('ren2men5', 'rén men').ok).toBe(true)
  expect(readsPinyin('lv3you2', 'lǚ yóu').ok).toBe(true)
  expect(readsPinyin('lu3you2', 'lǚ yóu').ok).toBe(false)
  expect(readsPinyin("xi1'an1", 'xī ān').ok).toBe(true)
  expect(readsPinyin('', 'xī ān').ok).toBe(false)
})
