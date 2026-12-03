import { cn } from '../lib/format'
import type { Track } from '../types'

interface CoverProps {
  track: Track
  className?: string
}

/** Square cover with an inset hairline and a soft top-left sheen. */
export function Cover({ track, className }: CoverProps) {
  return (
    <div
      className={cn(
        'relative isolate shrink-0 overflow-hidden bg-white/[0.05]',
        className,
      )}
    >
      <img
        src={track.cover}
        alt=""
        draggable={false}
        decoding="async"
        className="h-full w-full object-cover"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/12"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] bg-gradient-to-br from-white/14 via-transparent to-transparent opacity-50"
      />
    </div>
  )
}
