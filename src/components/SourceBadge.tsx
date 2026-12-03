import { cn } from '../lib/format'
import { SOURCE_LABEL, type MusicSource } from '../types'
import { SourceMark } from './BrandIcon'

interface SourceBadgeProps {
  source: MusicSource
  className?: string
}

export function SourceBadge({ source, className }: SourceBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/10 bg-white/[0.055] px-2.5 py-[5px]',
        'text-[10.5px] font-medium tracking-[0.01em] text-white/60',
        className,
      )}
    >
      <SourceMark source={source} className="h-3 w-3 text-white/45" />
      {SOURCE_LABEL[source]}
    </span>
  )
}
