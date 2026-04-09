import { useMemo, useState } from 'react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import { useAuthStore } from '@/stores/authStore'
import { usePatientStore } from '@/stores/patientStore'
import { useToastStore } from '@/stores/toastStore'
import type { MetricCode } from '@/types'
import { checkInstantAlert, metricMeta } from '@/utils/metrics'
import { addMeasurements } from '@/db/localDb'
import { track } from '@/utils/telemetry'

type BgPoint = Exclude<MetricCode, 'bp_systolic' | 'bp_diastolic' | 'hr'>

export default function MetricEntryCard() {
  const { account } = useAuthStore()
  const { patientId } = usePatientStore()
  const toast = useToastStore()

  const [mode, setMode] = useState<'bp' | 'bg'>('bp')
  const [measuredAt, setMeasuredAt] = useState(() => new Date().toISOString().slice(0, 16))

  const [sys, setSys] = useState('')
  const [dia, setDia] = useState('')
  const [hr, setHr] = useState('')

  const [bgPoint, setBgPoint] = useState<BgPoint>('bg_fasting')
  const [bgValue, setBgValue] = useState('')

  const dtIso = useMemo(() => {
    const d = new Date(measuredAt)
    return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString()
  }, [measuredAt])

  async function submit() {
    if (!account) return
    if (!patientId) {
      toast.push({ level: 'warning', title: '请先选择患者' })
      return
    }

    const rows: { metric_code: MetricCode; metric_value: number; unit: string; source: 'manual' }[] = []
    if (mode === 'bp') {
      const s = Number(sys)
      const d = Number(dia)
      const h = Number(hr)
      if (!Number.isFinite(s) || !Number.isFinite(d)) {
        toast.push({ level: 'warning', title: '请填写收缩压/舒张压' })
        return
      }
      rows.push({ metric_code: 'bp_systolic', metric_value: s, unit: metricMeta.bp_systolic.unit, source: 'manual' })
      rows.push({ metric_code: 'bp_diastolic', metric_value: d, unit: metricMeta.bp_diastolic.unit, source: 'manual' })
      if (Number.isFinite(h)) rows.push({ metric_code: 'hr', metric_value: h, unit: metricMeta.hr.unit, source: 'manual' })
    } else {
      const v = Number(bgValue)
      if (!Number.isFinite(v)) {
        toast.push({ level: 'warning', title: '请填写血糖数值' })
        return
      }
      rows.push({ metric_code: bgPoint, metric_value: v, unit: metricMeta[bgPoint].unit, source: 'manual' })
    }

    const payload = rows.map((r) => ({
      patient_id: patientId,
      recorded_by_account_id: account.id,
      metric_code: r.metric_code,
      metric_value: r.metric_value,
      unit: r.unit,
      measured_at: dtIso,
      note: null,
      source: r.source,
    }))

    await addMeasurements(payload)

    track('entry_submit', { mode, count: rows.length })

    const msg = rows.map((r) => checkInstantAlert(r)).filter(Boolean).join('；')
    toast.push({ level: msg ? 'warning' : 'success', title: msg ? `已记录（注意：${msg}）` : '已记录' })
    setSys('')
    setDia('')
    setHr('')
    setBgValue('')
  }

  return (
    <Card>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="text-base font-semibold text-zinc-900">快捷录入</div>
          <div className="mt-1 text-xs text-zinc-500">支持血压/心率与血糖；离线自动暂存</div>
        </div>
        <div className="flex gap-2">
          <Button variant={mode === 'bp' ? 'primary' : 'ghost'} size="sm" onClick={() => setMode('bp')}>
            血压/心率
          </Button>
          <Button variant={mode === 'bg' ? 'primary' : 'ghost'} size="sm" onClick={() => setMode('bg')}>
            血糖
          </Button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <label className="text-sm font-medium text-zinc-700" htmlFor="metric_measured_at">
            测量时间
          </label>
          <Input
            id="metric_measured_at"
            type="datetime-local"
            value={measuredAt}
            onChange={(e) => setMeasuredAt(e.target.value)}
          />
        </div>

        {mode === 'bp' ? (
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-sm font-medium text-zinc-700" htmlFor="metric_bp_sys">
                收缩压
              </label>
              <Input
                id="metric_bp_sys"
                inputMode="numeric"
                placeholder="如 135"
                value={sys}
                onChange={(e) => setSys(e.target.value)}
              />
            </div>
            <div>
              <label className="text-sm font-medium text-zinc-700" htmlFor="metric_bp_dia">
                舒张压
              </label>
              <Input
                id="metric_bp_dia"
                inputMode="numeric"
                placeholder="如 72"
                value={dia}
                onChange={(e) => setDia(e.target.value)}
              />
            </div>
            <div>
              <label className="text-sm font-medium text-zinc-700" htmlFor="metric_hr">
                心率
              </label>
              <Input id="metric_hr" inputMode="numeric" placeholder="可选" value={hr} onChange={(e) => setHr(e.target.value)} />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-zinc-700" htmlFor="metric_bg_point">
                时点
              </label>
              <Select id="metric_bg_point" value={bgPoint} onChange={(e) => setBgPoint(e.target.value as BgPoint)}>
                <option value="bg_fasting">空腹</option>
                <option value="bg_post_breakfast_2h">早餐后2h</option>
                <option value="bg_post_lunch_2h">午餐后2h</option>
                <option value="bg_post_dinner_2h">晚餐后2h</option>
                <option value="bg_bedtime">睡前</option>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium text-zinc-700" htmlFor="metric_bg_value">
                数值（mmol/L）
              </label>
              <Input
                id="metric_bg_value"
                inputMode="decimal"
                placeholder="如 9.8"
                value={bgValue}
                onChange={(e) => setBgValue(e.target.value)}
              />
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 flex justify-end">
        <Button onClick={() => void submit()}>提交</Button>
      </div>
    </Card>
  )
}
