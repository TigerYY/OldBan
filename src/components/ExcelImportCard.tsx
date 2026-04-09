import { useState } from 'react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import { Upload } from 'lucide-react'
import { parseImportFile } from '@/utils/excelImport'
import { useToastStore } from '@/stores/toastStore'
import { useAuthStore } from '@/stores/authStore'
import { usePatientStore } from '@/stores/patientStore'
import { addMeasurements } from '@/db/localDb'
import { track } from '@/utils/telemetry'

export default function ExcelImportCard() {
  const toast = useToastStore()
  const { account } = useAuthStore()
  const { patientId } = usePatientStore()
  const [busy, setBusy] = useState(false)
  const [last, setLast] = useState<{ total: number; accepted: number } | null>(null)

  async function onPick(file: File) {
    if (!account) return
    if (!patientId) {
      toast.push({ level: 'warning', title: '请先选择患者' })
      return
    }

    setBusy(true)
    try {
      const imported = await parseImportFile(file)
      if (imported.length === 0) {
        toast.push({ level: 'warning', title: '未识别到可导入的行', detail: '需要包含 measured_at / metric_code / metric_value 列' })
        return
      }

      const payload = imported.map((r) => ({
        patient_id: patientId,
        recorded_by_account_id: account.id,
        metric_code: r.metric_code,
        metric_value: r.metric_value,
        unit: r.unit ?? null,
        measured_at: r.measured_at,
        note: r.note ?? null,
        source: 'excel' as const,
      }))

      await addMeasurements(payload)
      track('excel_import', { count: payload.length })
      toast.push({ level: 'success', title: '导入成功', detail: `共 ${payload.length} 条` })
      setLast({ total: payload.length, accepted: payload.length })
    } catch (e) {
      toast.push({ level: 'error', title: '解析文件失败', detail: String(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="text-base font-semibold text-zinc-900">Excel 导入</div>
          <div className="mt-1 text-xs text-zinc-500">支持 .xlsx/.csv；列名支持中文或英文</div>
        </div>
        <div className="flex flex-col gap-2 md:flex-row">
          <Button
            variant="ghost"
            onClick={() => {
              track('excel_template_download')
              const csv =
                'measured_at,metric_code,metric_value,unit,note\n' +
                `${new Date().toISOString()},bp_systolic,135,mmHg,早晨\n` +
                `${new Date().toISOString()},bp_diastolic,72,mmHg,早晨\n` +
                `${new Date().toISOString()},bg_fasting,9.8,mmol/L,空腹\n`
              const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url
              a.download = 'mama_template.csv'
              a.click()
              URL.revokeObjectURL(url)
            }}
          >
            下载模板
          </Button>
          <label className="inline-flex cursor-pointer" aria-label="上传Excel或CSV文件">
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void onPick(f)
                e.currentTarget.value = ''
              }}
              disabled={busy}
            />
            <Button variant="secondary" disabled={busy}>
              <Upload className="mr-2 h-4 w-4" />
              上传文件
            </Button>
          </label>
        </div>
      </div>

      <div className="mt-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-700">
        推荐格式（首行表头）：measured_at, metric_code, metric_value, unit, note
      </div>
      {last ? <div className="mt-3 text-sm text-zinc-600">最近一次：{last.accepted}/{last.total} 条</div> : null}
    </Card>
  )
}
