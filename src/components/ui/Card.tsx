import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export default function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm md:p-5', className)}
      {...props}
    />
  )
}
