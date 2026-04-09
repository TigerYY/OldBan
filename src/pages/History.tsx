import { useEffect, useMemo, useState } from 'react'
import Card from '@/components/ui/Card'
import Select from '@/components/ui/Select'
import Button from '@/components/ui/Button'
import { useAuthStore } from '@/stores/authStore'
import { usePatientStore } from '@/stores/patientStore'
import type { MeasurementRow, MetricCode } from '@/types'
import TrendChart from '@/components/TrendChart'
import { metricMeta } from '@/utils/metrics'
import { listMeasurements } from '@/db/localDb'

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

  const metrics = metricOptions[selected]?.codes ?? ['bg_fasting']
  const sinceIso = useMemo(() => {
    const days = Number(range)
    return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
  }, [range])

  async function load() {
    if (!account || !patientId) return
    setBusy(true)
    try {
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
  }

  useEffect(() => {
    void load()
  }, [patientId, sinceIso, selected])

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
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-base font-semibold text-zinc-900">历史与趋势</div>
            <div className="mt-1 text-xs text-zinc-500">按指标查看趋势与记录</div>
          </div>
          <div className="flex flex-col gap-2 md:flex-row">
            <Select value={String(selected)} onChange={(e) => setSelected(Number(e.target.value))}>
              {metricOptions.map((m, idx) => (
                <option key={m.label} value={String(idx)}>
                  {m.label}
                </option>
              ))}
            </Select>
            <Select value={range} onChange={(e) => setRange(e.target.value as '7' | '30')}>
              <option value="7">近7天</option>
              <option value="30">近30天</option>
            </Select>
            <Button variant="secondary" onClick={() => void load()} disabled={busy}>
              刷新
            </Button>
          </div>
        </div>
      </Card>

      <TrendChart rows={rows} metrics={metrics} title="趋势图" />

      <Card>
        <div className="text-sm font-semibold text-zinc-900">最近50条</div>
        <div className="mt-3 divide-y divide-zinc-100">
          {list.map((r) => (
            <div key={r.id} className="flex items-center justify-between py-3">
              <div>
                <div className="text-sm text-zinc-900">{metricMeta[r.metric_code].label}</div>
                <div className="mt-1 text-xs text-zinc-500">{new Date(r.measured_at).toLocaleString()}</div>
              </div>
              <div className="text-right">
                <div className="text-sm font-semibold text-zinc-900">
                  {Number(r.metric_value).toFixed(1)} {metricMeta[r.metric_code].unit}
                </div>
                <div className="mt-1 text-xs text-zinc-500">{r.source}</div>
              </div>
            </div>
          ))}
          {list.length === 0 ? <div className="py-6 text-center text-sm text-zinc-500">暂无数据</div> : null}
        </div>
      </Card>
    </div>
  )
}
