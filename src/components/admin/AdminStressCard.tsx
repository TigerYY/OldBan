import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'

export default function AdminStressCard({
  busy,
  result,
  onRun,
}: {
  busy: boolean
  result: string
  onRun: () => Promise<void>
}) {
  return (
    <Card>
      <div className="text-sm font-semibold text-zinc-900">10组数据压力测试</div>
      <div className="mt-2 text-xs text-zinc-500">会写入 10 个患者 × 7天 × 3项 = 210 条记录</div>
      <div className="mt-3 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <Button variant="secondary" onClick={() => void onRun()} disabled={busy}>
          运行压力测试
        </Button>
        <div className="text-xs text-zinc-600">{result}</div>
      </div>
    </Card>
  )
}

