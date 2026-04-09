import { useEffect, useMemo, useState } from 'react'
import Card from '@/components/ui/Card'
import MetricEntryCard from '@/components/MetricEntryCard'
import VoiceEntryCard from '@/components/VoiceEntryCard'
import ExcelImportCard from '@/components/ExcelImportCard'
import { useAuthStore } from '@/stores/authStore'
import { usePatientStore } from '@/stores/patientStore'
import type { MeasurementRow } from '@/types'
import { computeBpAlerts } from '@/utils/metrics'
import { listMeasurements } from '@/db/localDb'

export default function Home() {
  const { account } = useAuthStore()
  const { patientId } = usePatientStore()
  const [recent, setRecent] = useState<MeasurementRow[]>([])

  async function refreshRecent() {
    if (!account || !patientId) return
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
    const rows = await listMeasurements({ patient_id: patientId, since, limit: 120, ascending: false })
    setRecent(rows)
  }

  useEffect(() => {
    void refreshRecent()
  }, [patientId])

  const alerts = useMemo(() => computeBpAlerts(recent), [recent])

  return (
    <div className="space-y-4 pb-20 md:pb-4">
      <Card>
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-base font-semibold text-zinc-900">今日概览</div>
            <div className="mt-1 text-xs text-zinc-500">最近7天数据摘要（患者维度）</div>
          </div>
          <div className="text-xs text-zinc-500">本地存储模式（支持加密共享）</div>
        </div>
        {alerts.length > 0 ? (
          <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <div className="font-semibold">提醒</div>
            <div className="mt-1 text-xs">{alerts[0].message}</div>
          </div>
        ) : (
          <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
            近7天暂无脉压差{'>'}60mmHg提醒
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <MetricEntryCard />
        <VoiceEntryCard />
      </div>
      <ExcelImportCard />
    </div>
  )
}
