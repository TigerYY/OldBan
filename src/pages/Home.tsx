import { useCallback, useEffect, useMemo, useState } from 'react'
import Card from '@/components/ui/Card'
import MetricEntryCard from '@/components/MetricEntryCard'
import VoiceEntryCard from '@/components/VoiceEntryCard'
import ExcelImportCard from '@/components/ExcelImportCard'
import { useAuthStore } from '@/stores/authStore'
import { usePatientStore } from '@/stores/patientStore'
import type { MeasurementRow } from '@/types'
import { computeBpAlerts } from '@/utils/metrics'
import { listMeasurements } from '@/db/localDb'
import PageHeader from '@/components/ui/PageHeader'
import Empty from '@/components/Empty'
import Button from '@/components/ui/Button'
import { useNavigate } from 'react-router-dom'
import { getABVariant } from '@/utils/experiments'
import { track } from '@/utils/telemetry'

export default function Home() {
  const { account } = useAuthStore()
  const { patientId } = usePatientStore()
  const nav = useNavigate()
  const [recent, setRecent] = useState<MeasurementRow[]>([])

  const homeLayout = useMemo(() => getABVariant('home_layout', account?.id), [account?.id])

  const refreshRecent = useCallback(async () => {
    if (!account || !patientId) return
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
    const rows = await listMeasurements({ patient_id: patientId, since, limit: 120, ascending: false })
    setRecent(rows)
  }, [account, patientId])

  useEffect(() => {
    void refreshRecent()
  }, [refreshRecent])

  const alerts = useMemo(() => computeBpAlerts(recent), [recent])

  const summary = useMemo(() => {
    const sevenDays = recent
    const count = sevenDays.length
    const last = sevenDays[0]
    return {
      count,
      lastAt: last ? new Date(last.measured_at).toLocaleString() : '暂无',
    }
  }, [recent])

  return (
    <div className="space-y-4 pb-20 md:pb-4">
      <Card>
        <PageHeader
          title="监测首页"
          subtitle="支持手动/语音/Excel录入，数据保存在本机（可加密导入导出共享）"
          right={
            <div className="text-sm text-zinc-600">近7天记录：{summary.count} 条</div>
          }
        />
        {alerts.length > 0 ? (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
            <div className="text-base font-semibold">提醒</div>
            <div className="mt-1 text-sm">{alerts[0].message}</div>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
            <div className="text-base font-semibold">状态良好</div>
            <div className="mt-1 text-sm">近7天暂无脉压差{'>'}60mmHg提醒</div>
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-2xl border border-zinc-200 bg-white p-4">
            <div className="text-sm font-medium text-zinc-600">最近一次记录时间</div>
            <div className="mt-1 text-lg font-semibold text-zinc-900">{summary.lastAt}</div>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-4">
            <div className="text-sm font-medium text-zinc-600">当前患者</div>
            <div className="mt-1 text-lg font-semibold text-zinc-900">{patientId ? '已选择' : '未选择'}</div>
          </div>
        </div>
      </Card>

      {!patientId ? (
        <Empty
          title="请先选择患者"
          detail="照护者/医生需要先在顶部选择患者；管理员可在管理页创建患者并绑定账号。"
          action={
            <Button variant="secondary" onClick={() => nav('/admin')}>
              去管理页
            </Button>
          }
        />
      ) : null}

      {patientId ? (
        <>
          {homeLayout === 'B' ? (
            <Card>
              <PageHeader
                title="快捷入口"
                subtitle="一键跳转到录入区域，减少滑动"
                right={
                  <div className="grid w-full grid-cols-3 gap-2 md:w-auto md:grid-cols-3">
                    <Button
                      variant="secondary"
                      onClick={() => {
                        track('home_quick_nav', { target: 'manual' })
                        document.getElementById('section_manual')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                      }}
                    >
                      手动录入
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        track('home_quick_nav', { target: 'voice' })
                        document.getElementById('section_voice')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                      }}
                    >
                      语音录入
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        track('home_quick_nav', { target: 'excel' })
                        document.getElementById('section_excel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                      }}
                    >
                      Excel导入
                    </Button>
                  </div>
                }
              />
            </Card>
          ) : null}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div id="section_manual" className="scroll-mt-24">
              <MetricEntryCard />
            </div>
            <div id="section_voice" className="scroll-mt-24">
              <VoiceEntryCard />
            </div>
          </div>
          <div id="section_excel" className="scroll-mt-24">
            <ExcelImportCard />
          </div>
        </>
      ) : null}
    </div>
  )
}
