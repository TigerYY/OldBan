import { useEffect, useRef } from 'react'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from 'chart.js'
import type { Chart } from 'chart.js'
import type { MeasurementRow, MetricCode } from '@/types'
import { metricMeta } from '@/utils/metrics'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend)

function toLabel(iso: string) {
  const d = new Date(iso)
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mi = String(d.getMinutes()).padStart(2, '0')
  return `${mm}-${dd} ${hh}:${mi}`
}

export default function TrendChart({
  rows,
  metrics,
  title,
  onCanvasReady,
}: {
  rows: MeasurementRow[]
  metrics: MetricCode[]
  title: string
  onCanvasReady?: (dataUrl: string) => void
}) {
  const chartRef = useRef<Chart<'line'> | null>(null)
  const filtered = rows.filter((r) => metrics.includes(r.metric_code))
  const labels = Array.from(
    new Set(filtered.map((r) => r.measured_at).sort((a, b) => new Date(a).getTime() - new Date(b).getTime())),
  )
  const labelMap = new Map(labels.map((x) => [x, toLabel(x)]))

  useEffect(() => {
    if (!onCanvasReady) return
    const canvas = chartRef.current?.canvas
    if (!canvas) return
    onCanvasReady(canvas.toDataURL('image/png'))
  }, [onCanvasReady, rows, metrics])

  const datasets = metrics.map((m, idx) => {
    const color = idx === 0 ? '#2563EB' : idx === 1 ? '#16A34A' : '#F59E0B'
    const byTime = new Map(filtered.filter((r) => r.metric_code === m).map((r) => [r.measured_at, r.metric_value]))
    return {
      label: metricMeta[m].label,
      data: labels.map((t) => (byTime.has(t) ? byTime.get(t) : null)),
      borderColor: color,
      backgroundColor: color,
      tension: 0.25,
      spanGaps: true,
    }
  })

  const data = {
    labels: labels.map((t) => labelMap.get(t)!),
    datasets,
  }

  return (
    <div>
      <div className="text-sm font-semibold text-zinc-900">{title}</div>
      <div className="mt-2 rounded-2xl border border-zinc-200 bg-white p-3">
        <Line
          ref={chartRef}
          data={data}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { position: 'top' as const },
              tooltip: { enabled: true },
            },
            scales: {
              x: { ticks: { maxRotation: 0, autoSkip: true } },
            },
          }}
          height={260}
        />
      </div>
    </div>
  )
}
