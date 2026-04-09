import { get, set } from 'idb-keyval'
import type { Account, Patient, PatientLink, MeasurementRow, Role, MetricCode } from '@/types'

export type LocalDbState = {
  version: 1
  accounts: Account[]
  patients: Patient[]
  links: PatientLink[]
  measurements: MeasurementRow[]
}

const KEY = 'mama_local_db_v1'

function emptyDb(): LocalDbState {
  return {
    version: 1,
    accounts: [],
    patients: [],
    links: [],
    measurements: [],
  }
}

export function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export async function loadDb(): Promise<LocalDbState> {
  const db = (await get(KEY)) as LocalDbState | undefined
  if (!db || db.version !== 1) return emptyDb()
  return db
}

export async function saveDb(db: LocalDbState) {
  await set(KEY, db)
}

export async function updateDb(mut: (db: LocalDbState) => void) {
  const db = await loadDb()
  const next: LocalDbState = JSON.parse(JSON.stringify(db))
  mut(next)
  await saveDb(next)
  return next
}

export async function listAccounts() {
  const db = await loadDb()
  return db.accounts.slice().sort((a, b) => a.created_at.localeCompare(b.created_at))
}

export async function getAccount(id: string) {
  const db = await loadDb()
  return db.accounts.find((a) => a.id === id) ?? null
}

export async function upsertAccount(account: Account) {
  await updateDb((db) => {
    const idx = db.accounts.findIndex((a) => a.id === account.id)
    if (idx >= 0) db.accounts[idx] = account
    else db.accounts.push(account)
  })
}

export async function createPatient(label: string): Promise<Patient> {
  const p: Patient = { id: makeId(), label, created_at: new Date().toISOString() }
  await updateDb((db) => {
    db.patients.push(p)
  })
  return p
}

export async function listPatients() {
  const db = await loadDb()
  return db.patients.slice().sort((a, b) => a.created_at.localeCompare(b.created_at))
}

export async function createLink(args: Omit<PatientLink, 'id' | 'created_at'>): Promise<PatientLink> {
  const link: PatientLink = { id: makeId(), created_at: new Date().toISOString(), ...args }
  await updateDb((db) => {
    db.links.push(link)
  })
  return link
}

export async function listLinks() {
  const db = await loadDb()
  return db.links.slice()
}

export async function addMeasurements(rows: Omit<MeasurementRow, 'id' | 'created_at'>[]) {
  await updateDb((db) => {
    const now = new Date().toISOString()
    for (const r of rows) {
      db.measurements.push({
        ...r,
        id: makeId(),
        created_at: now,
      })
    }
  })
}

export async function listMeasurements(args: {
  patient_id: string
  since?: string
  limit?: number
  metric_codes?: MetricCode[]
  ascending?: boolean
}) {
  const db = await loadDb()
  const since = args.since ? new Date(args.since).getTime() : null
  const filtered = db.measurements.filter((m) => {
    if (m.patient_id !== args.patient_id) return false
    if (since !== null && new Date(m.measured_at).getTime() < since) return false
    if (args.metric_codes && args.metric_codes.length > 0 && !args.metric_codes.includes(m.metric_code)) return false
    return true
  })
  filtered.sort((a, b) => {
    const d = new Date(a.measured_at).getTime() - new Date(b.measured_at).getTime()
    return args.ascending === false ? -d : d
  })
  if (typeof args.limit === 'number') return filtered.slice(0, args.limit)
  return filtered
}

export async function resolveAccessiblePatients(args: {
  account_id: string
  role: Role
  patient_id: string | null
}) {
  const db = await loadDb()
  if (args.role === 'admin') return db.patients
  if (args.role === 'patient') {
    const pid = args.patient_id
    if (!pid) return []
    return db.patients.filter((p) => p.id === pid)
  }

  const links = db.links.filter((l) => l.status === 'active')
  const ids = new Set<string>()
  for (const l of links) {
    if (args.role === 'caregiver' && l.caregiver_account_id === args.account_id) ids.add(l.patient_id)
    if (args.role === 'doctor' && l.doctor_account_id === args.account_id) ids.add(l.patient_id)
  }
  return db.patients.filter((p) => ids.has(p.id))
}

