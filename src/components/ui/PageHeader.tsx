import type { ReactNode } from 'react'

export default function PageHeader({
  title,
  subtitle,
  right,
}: {
  title: string
  subtitle?: string
  right?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <div>
        <div className="text-lg font-semibold text-zinc-900 md:text-xl">{title}</div>
        {subtitle ? <div className="mt-1 text-sm text-zinc-600">{subtitle}</div> : null}
      </div>
      {right ? <div className="flex flex-col gap-2 md:flex-row md:items-center">{right}</div> : null}
    </div>
  )
}

