import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../lib/format'

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  children: ReactNode
}

/** 44×44 icon button with a Russian accessible label. */
export function IconButton({ label, children, className, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      aria-label={label}
      className={cn(
        'press inline-flex h-11 w-11 items-center justify-center rounded-full text-white/70',
        'hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40',
        'disabled:opacity-40',
        className,
      )}
    >
      {children}
    </button>
  )
}
