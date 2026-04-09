import { useEffect, useState } from 'react'
import Card from '@/components/ui/Card'
import { useAuthStore } from '@/stores/authStore'
import { useToastStore } from '@/stores/toastStore'
import type { Account, MeasurementRow, Patient, PatientLink, Role } from '@/types'
import { createLink, createPatient, listAccounts, listPatients, loadDb, saveDb, upsertAccount } from '@/db/localDb'
import { makePinRecord } from '@/utils/crypto'
import { exportEncryptedBundle, importEncryptedBundle } from '@/utils/encryptedBundle'
import AdminPatientsCard from '@/components/admin/AdminPatientsCard'
import AdminAccountsCard from '@/components/admin/AdminAccountsCard'
import AdminLinksCard from '@/components/admin/AdminLinksCard'
import AdminShareCard from '@/components/admin/AdminShareCard'
import AdminStressCard from '@/components/admin/AdminStressCard'
import AdminTelemetryCard from '@/components/admin/AdminTelemetryCard'
import { track } from '@/utils/telemetry'

export default function Admin() {
  const toast = useToastStore()
  const { account, role } = useAuthStore()

  const [accounts, setAccounts] = useState<Account[]>([])
  const [patients, setPatients] = useState<{ id: string; label: string }[]>([])
  const [stressResult, setStressResult] = useState<string>('')
  const [busy, setBusy] = useState(false)

  async function refresh() {
    const a = await listAccounts()
    const p = await listPatients()
    setAccounts(a)
    setPatients(p.map((x) => ({ id: x.id, label: x.label })))
  }

  useEffect(() => {
    void refresh()
  }, [])

  if (role !== 'admin') {
    return (
      <Card>
        <div className="text-base font-semibold text-zinc-900">管理</div>
        <div className="mt-2 text-sm text-zinc-600">当前账号不是管理员，无法访问管理功能。</div>
      </Card>
    )
  }

  async function doCreatePatient(label: string) {
    const name = label.trim()
    if (!name) {
      toast.push({ level: 'warning', title: '请输入患者名称' })
      return
    }
    setBusy(true)
    try {
      await createPatient(name)
      toast.push({ level: 'success', title: '患者已创建' })
      await refresh()
    } finally {
      setBusy(false)
    }
  }

  async function doCreateAccount(args: { name: string; role: Role; pin: string; patientId: string | null }) {
    const name = args.name.trim()
    if (!name) {
      toast.push({ level: 'warning', title: '请输入账号名称' })
      return
    }
    if (!args.pin || args.pin.length < 4) {
      toast.push({ level: 'warning', title: 'PIN 至少4位' })
      return
    }
    if (args.role === 'patient' && !args.patientId) {
      toast.push({ level: 'warning', title: 'patient 账号需要绑定患者' })
      return
    }

    setBusy(true)
    try {
      const record = await makePinRecord(args.pin)
      const now = new Date().toISOString()
      const acc: Account = {
        id: crypto.randomUUID(),
        display_name: name,
        role: args.role,
        pin_salt_b64: record.pin_salt_b64,
        pin_hash_b64: record.pin_hash_b64,
        patient_id: args.role === 'patient' ? args.patientId : null,
        created_at: now,
      }
      await upsertAccount(acc)
      toast.push({ level: 'success', title: '账号已创建' })
      await refresh()
    } finally {
      setBusy(false)
    }
  }

  async function doCreateLink(args: { patientId: string; caregiverId: string | null; doctorId: string | null }) {
    if (!args.patientId) {
      toast.push({ level: 'warning', title: '请选择患者' })
      return
    }
    setBusy(true)
    try {
      await createLink({
        patient_id: args.patientId,
        caregiver_account_id: args.caregiverId,
        doctor_account_id: args.doctorId,
        status: 'active',
      })
      toast.push({ level: 'success', title: '绑定已创建' })
    } finally {
      setBusy(false)
    }
  }

  async function doExport(passphrase: string) {
    if (!passphrase || passphrase.length < 6) {
      toast.push({ level: 'warning', title: '导出密码至少6位' })
      return
    }
    setBusy(true)
    try {
      track('admin_export_bundle')
      const db = await loadDb()
      const blob = await exportEncryptedBundle(passphrase, db)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `mama_bundle_${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      toast.push({ level: 'success', title: '已导出加密数据包' })
    } finally {
      setBusy(false)
    }
  }

  async function doImport(args: { passphrase: string; mode: 'replace' | 'merge'; file: File }) {
    if (!args.passphrase) {
      toast.push({ level: 'warning', title: '请输入导入密码' })
      return
    }
    setBusy(true)
    try {
      track('admin_import_bundle', { mode: args.mode })
      const incoming = await importEncryptedBundle(args.passphrase, args.file)
      if (args.mode === 'replace') {
        await saveDb(incoming)
      } else {
        const current = await loadDb()
        const merged = {
          version: 1 as const,
          accounts: [...current.accounts, ...incoming.accounts].reduce<Account[]>((acc, cur) => {
            if (acc.some((x) => x.id === cur.id)) return acc
            acc.push(cur)
            return acc
          }, []),
          patients: [...current.patients, ...incoming.patients].reduce<Patient[]>((acc, cur) => {
            if (acc.some((x) => x.id === cur.id)) return acc
            acc.push(cur)
            return acc
          }, []),
          links: [...current.links, ...incoming.links].reduce<PatientLink[]>((acc, cur) => {
            if (acc.some((x) => x.id === cur.id)) return acc
            acc.push(cur)
            return acc
          }, []),
          measurements: [...current.measurements, ...incoming.measurements].reduce<MeasurementRow[]>((acc, cur) => {
            if (acc.some((x) => x.id === cur.id)) return acc
            acc.push(cur)
            return acc
          }, []),
        }
        await saveDb(merged)
      }
      toast.push({ level: 'success', title: '导入成功' })
      await refresh()
    } catch (e) {
      toast.push({ level: 'error', title: '导入失败', detail: String(e) })
    } finally {
      setBusy(false)
    }
  }

  async function runStress() {
    setBusy(true)
    try {
      track('admin_stress_run')
      const start = performance.now()
      const current = await loadDb()
      const basePatients = current.patients.length
      const baseMeasurements = current.measurements.length

      const now = Date.now()
      const m: MeasurementRow[] = []
      const newPatients: Patient[] = []
      for (let i = 0; i < 10; i++) {
        const pid = crypto.randomUUID()
        newPatients.push({ id: pid, label: `压力测试患者${i + 1}`, created_at: new Date().toISOString() })
        for (let d = 0; d < 7; d++) {
          const t = new Date(now - d * 24 * 60 * 60 * 1000)
          const measured = new Date(t.getFullYear(), t.getMonth(), t.getDate(), 8, 0, 0).toISOString()
          m.push({
            id: crypto.randomUUID(),
            patient_id: pid,
            recorded_by_account_id: account?.id ?? 'stress',
            metric_code: 'bp_systolic',
            metric_value: 120 + (i % 5),
            unit: 'mmHg',
            measured_at: measured,
            note: null,
            source: 'manual',
            created_at: new Date().toISOString(),
          })
          m.push({
            id: crypto.randomUUID(),
            patient_id: pid,
            recorded_by_account_id: account?.id ?? 'stress',
            metric_code: 'bp_diastolic',
            metric_value: 70 + (i % 3),
            unit: 'mmHg',
            measured_at: measured,
            note: null,
            source: 'manual',
            created_at: new Date().toISOString(),
          })
          m.push({
            id: crypto.randomUUID(),
            patient_id: pid,
            recorded_by_account_id: account?.id ?? 'stress',
            metric_code: 'bg_fasting',
            metric_value: 9 + (i % 4) * 0.5,
            unit: 'mmol/L',
            measured_at: measured,
            note: null,
            source: 'manual',
            created_at: new Date().toISOString(),
          })
        }
      }

      await saveDb({
        ...current,
        patients: [...current.patients, ...newPatients],
        measurements: [...current.measurements, ...m],
      })

      const end = performance.now()
      setStressResult(
        `写入完成：新增患者 ${newPatients.length}（原 ${basePatients}），新增记录 ${m.length}（原 ${baseMeasurements}），耗时 ${(end - start).toFixed(
          1,
        )}ms`,
      )
      toast.push({ level: 'success', title: '压力测试完成', detail: `耗时 ${(end - start).toFixed(1)}ms` })
      await refresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4 pb-20 md:pb-4">
      <Card>
        <div className="text-base font-semibold text-zinc-900">管理员工具（MVP）</div>
        <div className="mt-1 text-xs text-zinc-500">本地 IndexedDB 存储；支持加密导入/导出共享</div>
      </Card>

      <AdminPatientsCard busy={busy} onCreate={doCreatePatient} />
      <AdminAccountsCard busy={busy} patientOptions={patients} accountsCount={accounts.length} onCreate={doCreateAccount} />
      <AdminLinksCard busy={busy} patientOptions={patients} accounts={accounts} onCreate={doCreateLink} />
      <AdminShareCard busy={busy} onExport={doExport} onImport={doImport} />
      <AdminStressCard busy={busy} result={stressResult} onRun={runStress} />
      <AdminTelemetryCard />
    </div>
  )
}
