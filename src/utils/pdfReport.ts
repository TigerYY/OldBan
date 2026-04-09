import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import type { MeasurementRow, MetricCode } from '@/types'
import { metricMeta } from '@/utils/metrics'

function groupByMetric(rows: MeasurementRow[]) {
  const map = new Map<MetricCode, MeasurementRow[]>()
  for (const r of rows) {
    const list = map.get(r.metric_code) ?? []
    list.push(r)
    map.set(r.metric_code, list)
  }
  for (const [k, v] of map.entries()) {
    v.sort((a, b) => new Date(a.measured_at).getTime() - new Date(b.measured_at).getTime())
    map.set(k, v)
  }
  return map
}

function stats(values: number[]) {
  if (values.length === 0) return null
  const min = Math.min(...values)
  const max = Math.max(...values)
  const avg = values.reduce((a, b) => a + b, 0) / values.length
  return { min, max, avg }
}

export async function buildPdfReport(args: {
  title: string
  patientLabel: string
  periodLabel: string
  rows: MeasurementRow[]
  chartPngDataUrl?: string
}) {
  const doc = await PDFDocument.create()
  const page = doc.addPage([595.28, 841.89])
  const font = await doc.embedFont(StandardFonts.Helvetica)

  const margin = 40
  let y = 800

  page.drawText(args.title, { x: margin, y, size: 18, font, color: rgb(0.07, 0.09, 0.14) })
  y -= 28
  page.drawText(`患者：${args.patientLabel}`, { x: margin, y, size: 12, font, color: rgb(0.25, 0.29, 0.33) })
  y -= 16
  page.drawText(`周期：${args.periodLabel}`, { x: margin, y, size: 12, font, color: rgb(0.25, 0.29, 0.33) })
  y -= 24

  const grouped = groupByMetric(args.rows)
  page.drawText('指标摘要（min / max / avg）', { x: margin, y, size: 12, font })
  y -= 18

  for (const [code, list] of grouped.entries()) {
    const st = stats(list.map((r) => r.metric_value))
    if (!st) continue
    const meta = metricMeta[code]
    const line = `${meta.label}: ${st.min.toFixed(1)} / ${st.max.toFixed(1)} / ${st.avg.toFixed(1)} ${meta.unit}`
    page.drawText(line, { x: margin, y, size: 11, font })
    y -= 14
    if (y < 220) break
  }

  if (args.chartPngDataUrl) {
    const base64 = args.chartPngDataUrl.split(',')[1]
    if (base64) {
      const pngBytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
      const img = await doc.embedPng(pngBytes)
      const w = 515
      const h = (img.height / img.width) * w
      const iy = 200
      page.drawText('趋势图（截图）', { x: margin, y: iy + h + 10, size: 11, font })
      page.drawImage(img, { x: margin, y: iy, width: w, height: h })
    }
  }

  const bytes = await doc.save()
  return new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' })
}
