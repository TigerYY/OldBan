import type { MetricCode } from '@/types'

export type SpeechParsed =
  | { kind: 'bp'; systolic?: number; diastolic?: number; hr?: number }
  | { kind: 'bg'; code?: MetricCode; value?: number }
  | { kind: 'unknown' }

function findNumber(text: string, re: RegExp) {
  const m = text.match(re)
  if (!m) return undefined
  const v = Number(m[1])
  return Number.isFinite(v) ? v : undefined
}

export function parseSpeech(text: string): SpeechParsed {
  const t = text.replace(/\s+/g, '')
  const hasBp = /血压|收缩压|舒张压/.test(t)
  const hasBg = /血糖|空腹|早餐后|午餐后|晚餐后|睡前/.test(t)

  if (hasBp) {
    const sys = findNumber(t, /(?:收缩压|高压|血压)(\d{2,3})/)
    const dia = findNumber(t, /(?:舒张压|低压)(\d{2,3})/)
    const slash = t.match(/(\d{2,3})\/(\d{2,3})/)
    const sys2 = slash ? Number(slash[1]) : undefined
    const dia2 = slash ? Number(slash[2]) : undefined
    const hr = findNumber(t, /(?:心率|脉搏)(\d{2,3})/)
    return { kind: 'bp', systolic: sys ?? sys2, diastolic: dia ?? dia2, hr }
  }

  if (hasBg) {
    const value = findNumber(t, /血糖(\d+(?:\.\d+)?)/) ?? findNumber(t, /(\d+(?:\.\d+)?)mmol\/l/i)
    let code: MetricCode | undefined
    if (/空腹/.test(t)) code = 'bg_fasting'
    else if (/早餐后/.test(t)) code = 'bg_post_breakfast_2h'
    else if (/午餐后/.test(t)) code = 'bg_post_lunch_2h'
    else if (/晚餐后/.test(t)) code = 'bg_post_dinner_2h'
    else if (/睡前/.test(t)) code = 'bg_bedtime'
    return { kind: 'bg', code, value }
  }

  return { kind: 'unknown' }
}

