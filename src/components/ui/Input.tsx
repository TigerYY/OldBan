import type { InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export default function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'h-12 w-full rounded-xl border border-zinc-200 bg-white px-3 text-base text-zinc-900 outline-none transition placeholder:text-zinc-400 focus-visible:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-100',
        className,
      )}
      {...props}
    />
  )
}
