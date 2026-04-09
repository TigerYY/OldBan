import { useMemo, useState } from 'react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Select from '@/components/ui/Select'
import type { Account } from '@/types'

export default function AdminLinksCard({
  busy,
  patientOptions,
  accounts,
  onCreate,
}: {
  busy: boolean
  patientOptions: { id: string; label: string }[]
  accounts: Account[]
  onCreate: (args: { patientId: string; caregiverId: string | null; doctorId: string | null }) => Promise<void>
}) {
  const caregivers = useMemo(() => accounts.filter((a) => a.role === 'caregiver' || a.role === 'admin'), [accounts])
  const doctors = useMemo(() => accounts.filter((a) => a.role === 'doctor' || a.role === 'admin'), [accounts])

  const [patientId, setPatientId] = useState(patientOptions[0]?.id ?? '')
  const [caregiverId, setCaregiverId] = useState('')
  const [doctorId, setDoctorId] = useState('')

  return (
    <Card>
      <div className="text-sm font-semibold text-zinc-900">患者绑定（照护者/医生）</div>
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div>
          <div className="text-xs font-medium text-zinc-700">患者</div>
          <Select value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            {patientOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <div className="text-xs font-medium text-zinc-700">照护者账号（可空）</div>
          <Select value={caregiverId} onChange={(e) => setCaregiverId(e.target.value)}>
            <option value="">不设置</option>
            {caregivers.map((a) => (
              <option key={a.id} value={a.id}>
                {a.display_name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <div className="text-xs font-medium text-zinc-700">医生账号（可空）</div>
          <Select value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
            <option value="">不设置</option>
            {doctors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.display_name}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <Button
          onClick={() => {
            void onCreate({ patientId, caregiverId: caregiverId || null, doctorId: doctorId || null })
            setCaregiverId('')
            setDoctorId('')
          }}
          disabled={busy}
        >
          创建绑定
        </Button>
      </div>
    </Card>
  )
}

