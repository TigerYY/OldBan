import type { ReactNode } from 'react'

export default function Empty({
  title,
  detail,
  action,
}: {
  title: string
  detail?: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 text-center shadow-sm">
      <div className="text-lg font-semibold text-zinc-900">{title}</div>
      {detail ? <div className="mt-2 text-sm text-zinc-600">{detail}</div> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  )
}
