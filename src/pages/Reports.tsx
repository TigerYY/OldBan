import { useCallback, useEffect, useMemo, useState } from 'react'
import Card from '@/components/ui/Card'
import Select from '@/components/ui/Select'
import Button from '@/components/ui/Button'
import { useAuthStore } from '@/stores/authStore'
import { usePatientStore } from '@/stores/patientStore'
import type { MeasurementRow, MetricCode } from '@/types'
import TrendChart from '@/components/TrendChart'
import { buildPdfReport } from '@/utils/pdfReport'
import { listMeasurements } from '@/db/localDb'
import PageHeader from '@/components/ui/PageHeader'
import Empty from '@/components/Empty'
import { track } from '@/utils/telemetry'

const REPORT_METRICS: MetricCode[] = [
  'bp_systolic',
  'bp_diastolic',
  'hr',
  'bg_fasting',
  'bg_post_breakfast_2h',
  'bg_post_lunch_2h',
  'bg_post_dinner_2h',
  'bg_bedtime',
]

export default function Reports() {
  const { account, role } = useAuthStore()
  const { patientId, patients } = usePatientStore()
  const [range, setRange] = useState<'7' | '30'>('7')
  const [rows, setRows] = useState<MeasurementRow[]>([])
  const [busy, setBusy] = useState(false)
  const [chartDataUrl, setChartDataUrl] = useState<string | undefined>(undefined)

  const sinceIso = useMemo(() => {
    const days = Number(range)
    return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
  }, [range])


  const patientLabel = useMemo(() => {
    const p = patients.find((x) => x.id === patientId)
    return p?.label ?? (patientId ? patientId.slice(0, 8) : '未选择')
  }, [patients, patientId])

  const load = useCallback(async () => {
    if (!account || !patientId) return
    setBusy(true)
    try {
      const data = await listMeasurements({
        patient_id: patientId,
        since: sinceIso,
        limit: 12000,
        ascending: true,
        metric_codes: REPORT_METRICS,
      })
      setRows(data as MeasurementRow[])
    } finally {
      setBusy(false)
    }
  }, [account, patientId, sinceIso])

  useEffect(() => {
    void load()
  }, [load])

  async function generatePdf() {
    if (!patientId) return
    setBusy(true)
    try {
      track('pdf_generate', { range, rows: rows.length })
      const blob = await buildPdfReport({
        title: '居家监测报告',
        patientLabel,
        periodLabel: range === '7' ? '近7天' : '近30天',
        rows,
        chartPngDataUrl: chartDataUrl,
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `report_${patientLabel}_${range}d.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4 pb-20 md:pb-4">
      <Card>
        <PageHeader
          title="PDF 报告"
          subtitle="导出趋势与摘要（本地生成，适配微信下载）"
          right={
            <>
              <Select aria-label="选择时间范围" value={range} onChange={(e) => setRange(e.target.value as '7' | '30')}>
                <option value="7">近7天</option>
                <option value="30">近30天</option>
              </Select>
              <Button variant="secondary" onClick={() => void load()} disabled={busy}>
                {busy ? '加载中…' : '刷新'}
              </Button>
              <Button onClick={() => void generatePdf()} disabled={busy || rows.length === 0 || !patientId}>
                生成PDF
              </Button>
            </>
          }
        />
        <div className="mt-2 text-sm text-zinc-600">当前身份：{role || 'unknown'} · 当前患者：{patientLabel}</div>
      </Card>

      {!patientId ? (
        <Empty title="请先选择患者" detail="在页面顶部选择患者后即可生成报告。" />
      ) : (
        <TrendChart
          rows={rows}
          metrics={['bp_systolic', 'bp_diastolic', 'hr']}
          title="血压/心率（用于报告截图）"
          onCanvasReady={setChartDataUrl}
        />
      )}
    </div>
  )
}
