import { useCallback, useEffect, useMemo, useState } from 'react'
import Card from '@/components/ui/Card'
import Select from '@/components/ui/Select'
import Button from '@/components/ui/Button'
import { useAuthStore } from '@/stores/authStore'
import { usePatientStore } from '@/stores/patientStore'
import type { MeasurementRow, MetricCode } from '@/types'
import TrendChart from '@/components/TrendChart'
import { metricMeta } from '@/utils/metrics'
import { listMeasurements } from '@/db/localDb'
import PageHeader from '@/components/ui/PageHeader'
import Empty from '@/components/Empty'
import { track } from '@/utils/telemetry'

const metricOptions: { label: string; codes: MetricCode[] }[] = [
  { label: '血压/心率', codes: ['bp_systolic', 'bp_diastolic', 'hr'] },
  { label: '空腹血糖', codes: ['bg_fasting'] },
  { label: '餐后2h血糖', codes: ['bg_post_breakfast_2h', 'bg_post_lunch_2h', 'bg_post_dinner_2h'] },
  { label: '睡前血糖', codes: ['bg_bedtime'] },
]

export default function History() {
  const { account } = useAuthStore()
  const { patientId } = usePatientStore()
  const [range, setRange] = useState<'7' | '30'>('7')
  const [selected, setSelected] = useState(0)
  const [rows, setRows] = useState<MeasurementRow[]>([])
  const [busy, setBusy] = useState(false)

  const metrics = useMemo<MetricCode[]>(() => metricOptions[selected]?.codes ?? (['bg_fasting'] as MetricCode[]), [selected])
  const sinceIso = useMemo(() => {
    const days = Number(range)
    return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
  }, [range])

  const load = useCallback(async () => {
    if (!account || !patientId) return
    setBusy(true)
    try {
      track('history_load', { range, selected })
      const data = await listMeasurements({
        patient_id: patientId,
        since: sinceIso,
        limit: 4000,
        ascending: true,
      })
      setRows(data as MeasurementRow[])
    } finally {
      setBusy(false)
    }
  }, [account, patientId, range, selected, sinceIso])

  useEffect(() => {
    void load()
  }, [load])

  const list = useMemo(() => {
    const filtered = rows
      .filter((r) => metrics.includes(r.metric_code))
      .slice()
      .sort((a, b) => new Date(b.measured_at).getTime() - new Date(a.measured_at).getTime())
      .slice(0, 50)
    return filtered
  }, [rows, metrics])

  return (
    <div className="space-y-4 pb-20 md:pb-4">
      <Card>
        <PageHeader
          title="历史与趋势"
          subtitle="按指标查看趋势与最近记录"
          right={
            <>
              <Select
                aria-label="选择指标"
                value={String(selected)}
                onChange={(e) => setSelected(Number(e.target.value))}
              >
                {metricOptions.map((m, idx) => (
                  <option key={m.label} value={String(idx)}>
                    {m.label}
                  </option>
                ))}
              </Select>
              <Select aria-label="选择时间范围" value={range} onChange={(e) => setRange(e.target.value as '7' | '30')}>
                <option value="7">近7天</option>
                <option value="30">近30天</option>
              </Select>
              <Button variant="secondary" onClick={() => void load()} disabled={busy}>
                {busy ? '加载中…' : '刷新'}
              </Button>
            </>
          }
        />
      </Card>

      {!patientId ? (
        <Empty title="请先选择患者" detail="在页面顶部选择患者后即可查看历史与趋势。" />
      ) : (
        <>
          <TrendChart rows={rows} metrics={metrics} title="趋势图" />

          <Card>
            <div className="text-base font-semibold text-zinc-900">最近50条</div>
            <div className="mt-3 divide-y divide-zinc-100">
              {list.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <div className="text-base font-medium text-zinc-900">{metricMeta[r.metric_code].label}</div>
                    <div className="mt-1 text-sm text-zinc-600">{new Date(r.measured_at).toLocaleString()}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-semibold text-zinc-900">
                      {Number(r.metric_value).toFixed(1)} {metricMeta[r.metric_code].unit}
                    </div>
                    <div className="mt-1 text-sm text-zinc-500">{r.source}</div>
                  </div>
                </div>
              ))}
              {list.length === 0 ? <div className="py-6 text-center text-base text-zinc-600">暂无数据</div> : null}
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
