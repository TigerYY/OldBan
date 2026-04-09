import { describe, expect, it } from 'vitest'
import { parseSpeech } from '@/utils/speechParse'

describe('parseSpeech', () => {
  it('parses bp', () => {
    const r = parseSpeech('血压 128/66 心率 72')
    expect(r.kind).toBe('bp')
    if (r.kind !== 'bp') return
    expect(r.systolic).toBe(128)
    expect(r.diastolic).toBe(66)
    expect(r.hr).toBe(72)
  })

  it('parses bg', () => {
    const r = parseSpeech('空腹血糖 9.8')
    expect(r.kind).toBe('bg')
    if (r.kind !== 'bg') return
    expect(r.code).toBe('bg_fasting')
    expect(r.value).toBe(9.8)
  })
})

