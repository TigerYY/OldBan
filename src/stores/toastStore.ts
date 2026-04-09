import { create } from 'zustand'

export type ToastLevel = 'success' | 'warning' | 'error' | 'info'

export type ToastItem = {
  id: string
  level: ToastLevel
  title: string
  detail?: string
}

type ToastState = {
  toasts: ToastItem[]
  push: (toast: Omit<ToastItem, 'id'>) => void
  dismiss: (id: string) => void
  clear: () => void
}

function makeId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (toast) =>
    set((s) => ({
      toasts: [...s.toasts, { ...toast, id: makeId() }].slice(-4),
    })),
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  clear: () => set({ toasts: [] }),
}))

