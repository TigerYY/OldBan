import { useState } from 'react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'

export default function AdminShareCard({
  busy,
  onExport,
  onImport,
}: {
  busy: boolean
  onExport: (passphrase: string) => Promise<void>
  onImport: (args: { passphrase: string; mode: 'replace' | 'merge'; file: File }) => Promise<void>
}) {
  const [passphrase, setPassphrase] = useState('')
  const [importPassphrase, setImportPassphrase] = useState('')
  const [mode, setMode] = useState<'replace' | 'merge'>('merge')

  return (
    <Card>
      <div className="text-sm font-semibold text-zinc-900">加密导出/导入（共享）</div>
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <div className="text-xs font-medium text-zinc-700">导出密码（至少6位）</div>
          <Input type="password" value={passphrase} onChange={(e) => setPassphrase(e.target.value)} />
          <div className="mt-2">
            <Button variant="secondary" onClick={() => void onExport(passphrase)} disabled={busy}>
              导出加密数据包
            </Button>
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-zinc-700">导入密码</div>
          <Input type="password" value={importPassphrase} onChange={(e) => setImportPassphrase(e.target.value)} />
          <div className="mt-2">
            <div className="text-xs font-medium text-zinc-700">导入策略</div>
            <Select value={mode} onChange={(e) => setMode(e.target.value as 'replace' | 'merge')}>
              <option value="merge">合并（按id去重）</option>
              <option value="replace">覆盖（替换本机数据）</option>
            </Select>
          </div>
          <div className="mt-2">
            <label className="inline-flex cursor-pointer">
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void onImport({ passphrase: importPassphrase, mode, file: f })
                  e.currentTarget.value = ''
                }}
                disabled={busy}
              />
              <Button>导入加密数据包</Button>
            </label>
          </div>
        </div>
      </div>
    </Card>
  )
}
