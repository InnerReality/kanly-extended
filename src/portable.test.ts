import { describe, expect, it } from 'vitest'
import { deviceName, mergeStores, unpack, FORMAT } from './portable'
import type { Store } from './srs'

const card = (id: string, t: number) => ({ id, m: { s: 3, t }, reps: 1, lapses: 0 })
describe('portable progress', () => {
  it('merges two devices: each card as last asked, every review once, settings of the side used last', () => {
    const a: Store = { cards: { 人: card('人', 10), 日: card('日', 50) }, log: [{ t: 10, id: '人', ok: true }, { t: 50, id: '日', ok: true }], v: 2, tau: 1 }
    const b: Store = { cards: { 人: card('人', 90), 月: card('月', 80) }, log: [{ t: 10, id: '人', ok: true }, { t: 90, id: '人', ok: false }], v: 2, tau: 2 }
    const m = mergeStores(a, b)
    expect(Object.keys(m.cards).sort()).toEqual(['人', '日', '月'].sort())
    expect(m.cards['人'].m.t).toBe(90)
    expect(m.cards['日'].m.t).toBe(50)
    expect(m.log.map(l => l.t)).toEqual([10, 50, 90])
    expect(m.tau).toBe(2)
  })
  it('reads a .kanly file and Kanly\'s own export, and refuses anything else', () => {
    const store: Store = { cards: { 人: card('人', 1) }, log: [], v: 2 }
    const k = unpack(JSON.stringify({ format: FORMAT, version: 1, made: '2026-12-07T00:00:00Z', device: 'Chrome on Mac', counts: { cards: 1, reviews: 0, kana: 0, notes: 0 }, store, events: [], notes: {}, local: {} }))
    expect(k?.device).toBe('Chrome on Mac')
    const old = unpack(JSON.stringify({ ...store, events: [], notes: { 人: 'x' } }))
    expect(old?.counts.notes).toBe(1)
    expect(unpack('{"hello":1}')).toBeNull()
    expect(unpack('not json')).toBeNull()
    expect(unpack(JSON.stringify({ format: FORMAT, version: 99, store }))).toBeNull()
  })
  it('names the device in words', () => {
    expect(deviceName('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1')).toBe('Safari on iPhone')
    expect(deviceName('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0 Safari/537.36')).toBe('Chrome on Mac')
  })
})
