import { describe, expect, it } from 'vitest'
import { LINES } from './hanzi'
import { compoundOf } from './Sentence'

describe('the word a sentence line makes of the character asked', () => {
  it('finds the compound the line prints, in whichever form it prints it', () => {
    const c = compoundOf(LINES['tc27'], '時')  // 当时，他身无分文。
    expect(c?.w).toBe('當時')
    expect(c?.p).toBe('dàng shí')
    expect(c?.g).toBe('at once; right away')
    expect(compoundOf(LINES['tc0'], '人')).toBeUndefined()  // 对事不对人。: 人 stands as a word of its own
    expect(compoundOf(LINES['tc163'], '学')?.p).toBe('jiào xué')  // 教学相长。: 教學 teaching; instruction
    expect(compoundOf(LINES['tc72'], '学')).toBeUndefined()  // 他不必上学。: 学 stands as a word of its own here
  })
})
