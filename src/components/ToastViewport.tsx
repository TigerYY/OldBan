import { cn } from '@/lib/utils'
import { useToastStore } from '@/stores/toastStore'

export default function ToastViewport() {
  const { toasts, dismiss } = useToastStore()
  return (
    <div
      className="fixed inset-x-0 top-3 z-50 mx-auto flex w-full max-w-md flex-col gap-2 px-3"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const bar =
          t.level === 'success'
            ? 'bg-emerald-600'
            : t.level === 'warning'
              ? 'bg-amber-500'
              : t.level === 'error'
                ? 'bg-red-600'
                : 'bg-blue-600'
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => dismiss(t.id)}
            className="text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
            aria-label={`通知：${t.title}，点击关闭`}
          >
            <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-lg">
              <div className={cn('h-1.5', bar)} />
              <div className="p-3">
                <div className="text-base font-semibold text-zinc-900">{t.title}</div>
                {t.detail ? <div className="mt-1 text-sm text-zinc-700">{t.detail}</div> : null}
                <div className="mt-2 text-sm text-zinc-500">点击关闭</div>
              </div>
            </div>
          </button>
        )
      })}
    </div>
  )
}
