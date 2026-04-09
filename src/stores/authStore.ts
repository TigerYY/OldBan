import { create } from 'zustand'
import type { Account, Role } from '@/types'
import { getAccount, listAccounts, makeId, upsertAccount } from '@/db/localDb'
import { makePinRecord, verifyPin } from '@/utils/crypto'

const SESSION_KEY = 'mama_session_account_id'

type AuthState = {
  status: 'idle' | 'loading' | 'ready'
  account: Account | null
  role: Role | null
  init: () => Promise<void>
  listAccounts: () => Promise<Account[]>
  bootstrapAdmin: (args: { display_name: string; pin: string }) => Promise<Account>
  signIn: (args: { account_id: string; pin: string }) => Promise<boolean>
  signOut: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  status: 'idle',
  account: null,
  role: null,
  init: async () => {
    set({ status: 'loading' })

    const existingId = localStorage.getItem(SESSION_KEY)
    if (existingId) {
      const acc = await getAccount(existingId)
      if (acc) {
        set({ account: acc, role: acc.role })
      } else {
        localStorage.removeItem(SESSION_KEY)
      }
    }

    set({ status: 'ready' })
  },
  listAccounts: async () => {
    return listAccounts()
  },
  bootstrapAdmin: async ({ display_name, pin }) => {
    const accounts = await listAccounts()
    if (accounts.length > 0) return accounts[0]
    const record = await makePinRecord(pin)
    const now = new Date().toISOString()
    const admin: Account = {
      id: makeId(),
      display_name,
      role: 'admin',
      pin_salt_b64: record.pin_salt_b64,
      pin_hash_b64: record.pin_hash_b64,
      patient_id: null,
      created_at: now,
    }
    await upsertAccount(admin)
    localStorage.setItem(SESSION_KEY, admin.id)
    set({ account: admin, role: admin.role })
    return admin
  },
  signIn: async ({ account_id, pin }) => {
    const acc = await getAccount(account_id)
    if (!acc) return false
    const ok = await verifyPin(pin, acc)
    if (!ok) return false
    localStorage.setItem(SESSION_KEY, acc.id)
    set({ account: acc, role: acc.role })
    return true
  },
  signOut: async () => {
    localStorage.removeItem(SESSION_KEY)
    set({ account: null, role: null })
  },
}))
