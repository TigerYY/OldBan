import * as XLSX from 'xlsx'
import type { MetricCode } from '@/types'

type ImportedRow = {
  measured_at: string
  metric_code: MetricCode
  metric_value: number
  unit?: string
  note?: string
}

const codeAliases: Record<string, MetricCode> = {
  bp_systolic: 'bp_systolic',
  bp_diastolic: 'bp_diastolic',
  hr: 'hr',
  bg_fasting: 'bg_fasting',
  bg_post_breakfast_2h: 'bg_post_breakfast_2h',
  bg_post_lunch_2h: 'bg_post_lunch_2h',
  bg_post_dinner_2h: 'bg_post_dinner_2h',
  bg_bedtime: 'bg_bedtime',
  收缩压: 'bp_systolic',
  舒张压: 'bp_diastolic',
  心率: 'hr',
  空腹血糖: 'bg_fasting',
  早餐后2h血糖: 'bg_post_breakfast_2h',
  午餐后2h血糖: 'bg_post_lunch_2h',
  晚餐后2h血糖: 'bg_post_dinner_2h',
  睡前血糖: 'bg_bedtime',
}

function parseExcelDate(v: unknown) {
  if (typeof v === 'string') {
    const d = new Date(v)
    if (!Number.isNaN(d.getTime())) return d.toISOString()
  }
  if (typeof v === 'number') {
    const d = XLSX.SSF.parse_date_code(v)
    if (d) {
      const iso = new Date(Date.UTC(d.y, d.m - 1, d.d, d.H, d.M, d.S)).toISOString()
      return iso
    }
  }
  return null
}

export async function parseImportFile(file: File): Promise<ImportedRow[]> {
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array' })
  const sheetName = wb.SheetNames[0]
  const ws = wb.Sheets[sheetName]
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' })

  const out: ImportedRow[] = []
  for (const r of rows) {
    const measuredAtRaw = (r['measured_at'] ?? r['时间'] ?? r['测量时间'] ?? '') as unknown
    const metricRaw = (r['metric_code'] ?? r['指标'] ?? r['项目'] ?? '') as unknown
    const valueRaw = (r['metric_value'] ?? r['数值'] ?? r['值'] ?? '') as unknown
    const unitRaw = (r['unit'] ?? r['单位'] ?? '') as unknown
    const noteRaw = (r['note'] ?? r['备注'] ?? '') as unknown

    const measured_at = parseExcelDate(measuredAtRaw) ?? (typeof measuredAtRaw === 'string' ? new Date(measuredAtRaw).toISOString() : null)
    const metricKey = typeof metricRaw === 'string' ? metricRaw.trim() : ''
    const metric_code = codeAliases[metricKey]
    const metric_value = typeof valueRaw === 'number' ? valueRaw : Number(String(valueRaw).trim())

    if (!measured_at || !metric_code || !Number.isFinite(metric_value)) continue

    out.push({
      measured_at,
      metric_code,
      metric_value,
      unit: typeof unitRaw === 'string' ? unitRaw : undefined,
      note: typeof noteRaw === 'string' ? noteRaw : undefined,
    })
  }
  return out
}

