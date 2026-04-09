import type { SelectHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export default function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'h-12 w-full rounded-xl border border-zinc-200 bg-white px-3 text-base text-zinc-900 outline-none transition focus-visible:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-100',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  )
}
