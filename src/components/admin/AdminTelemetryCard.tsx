import { useState } from 'react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Select from '@/components/ui/Select'
import { clearTelemetry, exportTelemetryBlob, getTelemetrySummary } from '@/utils/telemetry'
import { getForcedVariant, getABVariant, setForcedVariant, type ABVariant } from '@/utils/experiments'
import { useAuthStore } from '@/stores/authStore'
import { useToastStore } from '@/stores/toastStore'

export default function AdminTelemetryCard() {
  const toast = useToastStore()
  const { account } = useAuthStore()
  const [, forceRefresh] = useState(0)

  const summary = getTelemetrySummary()
  const forced = getForcedVariant('home_layout')
  const effective = getABVariant('home_layout', account?.id)

  function download(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Card>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="text-lg font-semibold text-zinc-900">实验与行为指标</div>
          <div className="mt-1 text-sm text-zinc-600">本地采集，不上传服务器；用于迭代验证与A/B对比</div>
        </div>
        <div className="flex flex-col gap-2 md:flex-row">
          <Button
            variant="secondary"
            onClick={() => {
              const blob = exportTelemetryBlob()
              download(blob, `telemetry_${new Date().toISOString().slice(0, 10)}.json`)
              toast.push({ level: 'success', title: '已导出行为数据' })
            }}
          >
            导出行为数据
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              clearTelemetry()
              forceRefresh((x) => x + 1)
              toast.push({ level: 'success', title: '已清空行为数据' })
            }}
          >
            清空数据
          </Button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="text-sm font-medium text-zinc-600">事件总数</div>
          <div className="mt-1 text-2xl font-semibold text-zinc-900">{summary.total}</div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="text-sm font-medium text-zinc-600">最近事件</div>
          <div className="mt-1 text-base font-semibold text-zinc-900">
            {summary.lastTs ? new Date(summary.lastTs).toLocaleString() : '暂无'}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="text-sm font-medium text-zinc-600">首页布局实验</div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Select
              aria-label="首页布局实验开关"
              value={(forced || 'auto') as string}
              onChange={(e) => {
                const v = e.target.value
                if (v === 'auto') setForcedVariant('home_layout', null)
                else setForcedVariant('home_layout', v as ABVariant)
                forceRefresh((x) => x + 1)
                toast.push({ level: 'success', title: `已设置：${v === 'auto' ? '自动分流' : `固定为${v}`}` })
              }}
            >
              <option value="auto">自动分流</option>
              <option value="A">固定A</option>
              <option value="B">固定B</option>
            </Select>
            <div className="flex items-center justify-center rounded-2xl border border-zinc-200 bg-zinc-50 px-3 text-sm font-semibold text-zinc-900">
              当前：{effective}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
        <div className="text-sm font-semibold text-zinc-900">事件概览</div>
        <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
          {Object.entries(summary.byName)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
            .map(([k, v]) => (
              <div key={k} className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-3 py-2">
                <div className="text-sm text-zinc-700">{k}</div>
                <div className="text-sm font-semibold text-zinc-900">{v}</div>
              </div>
            ))}
        </div>
      </div>
    </Card>
  )
}
