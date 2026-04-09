import { useMemo, useRef, useState } from 'react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import { Mic, Square } from 'lucide-react'
import { useToastStore } from '@/stores/toastStore'
import { parseSpeech } from '@/utils/speechParse'
import type { MetricCode } from '@/types'
import { metricMeta } from '@/utils/metrics'
import { useAuthStore } from '@/stores/authStore'
import { usePatientStore } from '@/stores/patientStore'
import { addMeasurements } from '@/db/localDb'
import { track } from '@/utils/telemetry'

type BgPoint = Exclude<MetricCode, 'bp_systolic' | 'bp_diastolic' | 'hr'>

type SpeechRecognitionResultItemLike = { transcript: string }
type SpeechRecognitionResultLike = { 0: SpeechRecognitionResultItemLike; length: number }
type SpeechRecognitionEventLike = { results: ArrayLike<SpeechRecognitionResultLike> }
type SpeechRecognitionErrorEventLike = { error?: string }

type SpeechRecognitionLike = {
  start: () => void
  stop: () => void
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null
  onend: (() => void) | null
  continuous: boolean
  interimResults: boolean
  lang: string
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike

function getRecognizer(): SpeechRecognitionLike | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition
  if (!Ctor) return null
  return new Ctor()
}

export default function VoiceEntryCard() {
  const toast = useToastStore()
  const { account } = useAuthStore()
  const { patientId } = usePatientStore()

  const recognizerRef = useRef<SpeechRecognitionLike | null>(null)
  const [running, setRunning] = useState(false)
  const [transcript, setTranscript] = useState('')

  const [measuredAt, setMeasuredAt] = useState(() => new Date().toISOString().slice(0, 16))
  const [kind, setKind] = useState<'bp' | 'bg'>('bp')
  const [sys, setSys] = useState('')
  const [dia, setDia] = useState('')
  const [hr, setHr] = useState('')
  const [bgPoint, setBgPoint] = useState<BgPoint>('bg_fasting')
  const [bgValue, setBgValue] = useState('')

  const supported = useMemo(() => Boolean(getRecognizer()), [])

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

    const rows: { metric_code: MetricCode; metric_value: number; unit: string; source: 'voice' }[] = []
    if (kind === 'bp') {
      const s = Number(sys)
      const d = Number(dia)
      const h = Number(hr)
      if (!Number.isFinite(s) || !Number.isFinite(d)) {
        toast.push({ level: 'warning', title: '请补全收缩压/舒张压' })
        return
      }
      rows.push({ metric_code: 'bp_systolic', metric_value: s, unit: metricMeta.bp_systolic.unit, source: 'voice' })
      rows.push({ metric_code: 'bp_diastolic', metric_value: d, unit: metricMeta.bp_diastolic.unit, source: 'voice' })
      if (Number.isFinite(h)) rows.push({ metric_code: 'hr', metric_value: h, unit: metricMeta.hr.unit, source: 'voice' })
    } else {
      const v = Number(bgValue)
      if (!Number.isFinite(v)) {
        toast.push({ level: 'warning', title: '请补全血糖数值' })
        return
      }
      rows.push({ metric_code: bgPoint, metric_value: v, unit: metricMeta[bgPoint].unit, source: 'voice' })
    }

    const payload = rows.map((r) => ({
      patient_id: patientId,
      recorded_by_account_id: account.id,
      metric_code: r.metric_code,
      metric_value: r.metric_value,
      unit: r.unit,
      measured_at: dtIso,
      note: transcript || null,
      source: 'voice' as const,
    }))

    await addMeasurements(payload)

    track('voice_submit', { kind, count: rows.length, supported })

    toast.push({ level: 'success', title: '已记录（语音）' })
  }

  function fillFromSpeech() {
    track('voice_parse')
    const parsed = parseSpeech(transcript)
    if (parsed.kind === 'bp') {
      setKind('bp')
      if (typeof parsed.systolic === 'number') setSys(String(parsed.systolic))
      if (typeof parsed.diastolic === 'number') setDia(String(parsed.diastolic))
      if (typeof parsed.hr === 'number') setHr(String(parsed.hr))
      toast.push({ level: 'info', title: '已解析为血压/心率表单' })
      return
    }
    if (parsed.kind === 'bg') {
      setKind('bg')
      if (parsed.code) setBgPoint(parsed.code as BgPoint)
      if (typeof parsed.value === 'number') setBgValue(String(parsed.value))
      toast.push({ level: 'info', title: '已解析为血糖表单' })
      return
    }
    toast.push({ level: 'warning', title: '未识别到结构化内容', detail: '你可以手动修改表单后提交' })
  }

  function start() {
    const rec = getRecognizer()
    if (!rec) {
      toast.push({ level: 'warning', title: '当前环境不支持语音识别', detail: '请改用手动录入' })
      track('voice_start_unsupported')
      return
    }
    recognizerRef.current = rec
    rec.continuous = true
    rec.interimResults = true
    rec.lang = 'zh-CN'
    rec.onresult = (ev) => {
      const parts: string[] = []
      for (let i = 0; i < ev.results.length; i++) {
        parts.push(ev.results[i][0].transcript)
      }
      setTranscript(parts.join(' '))
    }
    rec.onerror = (ev) => {
      toast.push({ level: 'error', title: '语音识别失败', detail: String(ev?.error || '') })
      setRunning(false)
    }
    rec.onend = () => setRunning(false)
    setTranscript('')
    setRunning(true)
    track('voice_start')
    rec.start()
  }

  function stop() {
    recognizerRef.current?.stop()
    setRunning(false)
    track('voice_stop')
  }

  return (
    <Card>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="text-base font-semibold text-zinc-900">语音录入</div>
          <div className="mt-1 text-sm text-zinc-600">微信内置浏览器可能不支持，自动降级</div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant={kind === 'bp' ? 'primary' : 'ghost'} onClick={() => setKind('bp')}>
            血压/心率
          </Button>
          <Button size="sm" variant={kind === 'bg' ? 'primary' : 'ghost'} onClick={() => setKind('bg')}>
            血糖
          </Button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <div className="text-sm font-medium text-zinc-700">测量时间</div>
          <Input type="datetime-local" value={measuredAt} onChange={(e) => setMeasuredAt(e.target.value)} />
        </div>

        <div>
          <div className="text-sm font-medium text-zinc-700">语音转写</div>
          <div className="mt-1 flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={!supported || running}
              onClick={start}
              className="w-full"
            >
              <Mic className="mr-2 h-4 w-4" />
              开始
            </Button>
            <Button size="sm" variant="danger" disabled={!running} onClick={stop} className="w-full">
              <Square className="mr-2 h-4 w-4" />
              停止
            </Button>
          </div>
        </div>
      </div>

      <div className="mt-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-800">
        {transcript || '说“血压 128/66 心率 72”或“空腹血糖 9.8”'}
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        {kind === 'bp' ? (
          <div className="grid grid-cols-3 gap-2">
            <div>
              <div className="text-sm font-medium text-zinc-700">收缩压</div>
              <Input inputMode="numeric" value={sys} onChange={(e) => setSys(e.target.value)} />
            </div>
            <div>
              <div className="text-sm font-medium text-zinc-700">舒张压</div>
              <Input inputMode="numeric" value={dia} onChange={(e) => setDia(e.target.value)} />
            </div>
            <div>
              <div className="text-sm font-medium text-zinc-700">心率</div>
              <Input inputMode="numeric" value={hr} onChange={(e) => setHr(e.target.value)} />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            <div>
              <div className="text-sm font-medium text-zinc-700">时点</div>
              <Select value={bgPoint} onChange={(e) => setBgPoint(e.target.value as BgPoint)}>
                <option value="bg_fasting">空腹</option>
                <option value="bg_post_breakfast_2h">早餐后2h</option>
                <option value="bg_post_lunch_2h">午餐后2h</option>
                <option value="bg_post_dinner_2h">晚餐后2h</option>
                <option value="bg_bedtime">睡前</option>
              </Select>
            </div>
            <div>
              <div className="text-sm font-medium text-zinc-700">数值（mmol/L）</div>
              <Input inputMode="decimal" value={bgValue} onChange={(e) => setBgValue(e.target.value)} />
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-2 md:flex-row md:justify-end">
        <Button variant="ghost" onClick={fillFromSpeech}>
          从转写解析到表单
        </Button>
        <Button onClick={() => void submit()}>确认提交</Button>
      </div>
    </Card>
  )
}
