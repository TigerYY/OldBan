import { useMemo, useState } from 'react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import type { Role } from '@/types'

export default function AdminAccountsCard({
  busy,
  patientOptions,
  accountsCount,
  onCreate,
}: {
  busy: boolean
  patientOptions: { id: string; label: string }[]
  accountsCount: number
  onCreate: (args: { name: string; role: Role; pin: string; patientId: string | null }) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [role, setRole] = useState<Role>('caregiver')
  const [pin, setPin] = useState('')
  const [patientId, setPatientId] = useState('')

  const hasPatients = patientOptions.length > 0
  const defaultPatientId = useMemo(() => (hasPatients ? patientOptions[0].id : ''), [hasPatients, patientOptions])

  return (
    <Card>
      <div className="text-sm font-semibold text-zinc-900">创建账号</div>
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <div className="text-xs font-medium text-zinc-700">名称</div>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="如：大女儿" />
        </div>
        <div>
          <div className="text-xs font-medium text-zinc-700">角色</div>
          <Select value={role} onChange={(e) => setRole(e.target.value as Role)}>
            <option value="patient">patient</option>
            <option value="caregiver">caregiver</option>
            <option value="doctor">doctor</option>
            <option value="admin">admin</option>
          </Select>
        </div>

        {role === 'patient' ? (
          <div className="md:col-span-2">
            <div className="text-xs font-medium text-zinc-700">绑定患者</div>
            <Select
              value={patientId || defaultPatientId}
              onChange={(e) => setPatientId(e.target.value)}
              disabled={!hasPatients}
            >
              {patientOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </Select>
          </div>
        ) : null}

        <div className="md:col-span-2">
          <div className="text-xs font-medium text-zinc-700">PIN（至少4位）</div>
          <Input inputMode="numeric" type="password" value={pin} onChange={(e) => setPin(e.target.value)} />
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <Button
          onClick={() => {
            void onCreate({ name: name.trim(), role, pin, patientId: role === 'patient' ? (patientId || defaultPatientId || null) : null })
            setName('')
            setPin('')
          }}
          disabled={busy}
        >
          创建账号
        </Button>
      </div>
      <div className="mt-3 text-xs text-zinc-500">已存在账号：{accountsCount}</div>
    </Card>
  )
}

