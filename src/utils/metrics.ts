import type { MetricCode, MeasurementRow } from '@/types'

export const metricMeta: Record<MetricCode, { label: string; unit: string }> = {
  bp_systolic: { label: '收缩压', unit: 'mmHg' },
  bp_diastolic: { label: '舒张压', unit: 'mmHg' },
  hr: { label: '心率', unit: 'bpm' },
  bg_fasting: { label: '空腹血糖', unit: 'mmol/L' },
  bg_post_breakfast_2h: { label: '早餐后2h血糖', unit: 'mmol/L' },
  bg_post_lunch_2h: { label: '午餐后2h血糖', unit: 'mmol/L' },
  bg_post_dinner_2h: { label: '晚餐后2h血糖', unit: 'mmol/L' },
  bg_bedtime: { label: '睡前血糖', unit: 'mmol/L' },
}

export function isBloodGlucose(code: MetricCode) {
  return code.startsWith('bg_')
}

export function computeBpAlerts(rows: MeasurementRow[]) {
  const byTime = new Map<string, { sys?: number; dia?: number }>()
  for (const r of rows) {
    const key = `${r.patient_id}|${r.measured_at}`
    const cur = byTime.get(key) ?? {}
    if (r.metric_code === 'bp_systolic') cur.sys = r.metric_value
    if (r.metric_code === 'bp_diastolic') cur.dia = r.metric_value
    byTime.set(key, cur)
  }

  const alerts: { measured_at: string; message: string }[] = []
  for (const [key, v] of byTime.entries()) {
    if (typeof v.sys === 'number' && typeof v.dia === 'number') {
      const pulsePressure = v.sys - v.dia
      if (pulsePressure > 60) {
        alerts.push({ measured_at: key.split('|')[1] ?? '', message: '脉压差>60mmHg，建议就医评估' })
      }
    }
  }
  return alerts
}

export function checkInstantAlert(row: { metric_code: MetricCode; metric_value: number }) {
  if (row.metric_code === 'bp_systolic' && row.metric_value > 140) return '收缩压>140mmHg'
  if (row.metric_code === 'bp_diastolic' && row.metric_value < 60) return '舒张压<60mmHg'
  if (row.metric_code.startsWith('bg_') && row.metric_value > 13) return '血糖>13mmol/L'
  return null
}
