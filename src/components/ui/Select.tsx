import type { SelectHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export default function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  )
}

