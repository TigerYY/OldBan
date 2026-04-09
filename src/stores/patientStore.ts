import { create } from 'zustand'
import { useAuthStore } from '@/stores/authStore'
import { resolveAccessiblePatients } from '@/db/localDb'

type PatientOption = {
  id: string
  label: string
}

type PatientState = {
  status: 'idle' | 'loading' | 'ready'
  patientId: string | null
  patients: PatientOption[]
  refresh: () => Promise<void>
  setPatientId: (id: string) => void
}

export const usePatientStore = create<PatientState>((set, get) => ({
  status: 'idle',
  patientId: null,
  patients: [],
  setPatientId: (id) => set({ patientId: id }),
  refresh: async () => {
    const auth = useAuthStore.getState()
    if (!auth.account || !auth.role) {
      set({ status: 'ready', patients: [], patientId: null })
      return
    }

    set({ status: 'loading' })

    const patients = await resolveAccessiblePatients({
      account_id: auth.account.id,
      role: auth.role,
      patient_id: auth.account.patient_id,
    })

    const options: PatientOption[] = patients.map((p) => ({ id: p.id, label: p.label }))

    const validIds = new Set(options.map((o) => o.id))
    const nextPatientId = get().patientId && validIds.has(get().patientId!)
      ? get().patientId
      : options[0]?.id ?? null

    set({ status: 'ready', patients: options, patientId: nextPatientId })
  },
}))
