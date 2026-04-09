import { useState } from 'react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'

export default function AdminPatientsCard({
  busy,
  onCreate,
}: {
  busy: boolean
  onCreate: (label: string) => Promise<void>
}) {
  const [name, setName] = useState('')

  return (
    <Card>
      <div className="text-sm font-semibold text-zinc-900">创建患者</div>
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-[1fr_160px]">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="如：妈妈" />
        <Button
          variant="secondary"
          onClick={() => {
            void onCreate(name.trim())
            setName('')
          }}
          disabled={busy}
        >
          创建
        </Button>
      </div>
    </Card>
  )
}

