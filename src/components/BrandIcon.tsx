import { cn } from '../lib/format'
import type { MusicSource } from '../types'

/**
 * Brand marks drawn inline: the current lucide set ships no brand glyphs,
 * so we keep the two silhouettes ourselves at the exact optical size.
 */
export function YoutubeMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M21.58 7.19a2.62 2.62 0 0 0-1.84-1.85C18.14 4.9 12 4.9 12 4.9s-6.14 0-7.74.44A2.62 2.62 0 0 0 2.42 7.2C2 8.81 2 12 2 12s0 3.19.42 4.81a2.62 2.62 0 0 0 1.84 1.85c1.6.44 7.74.44 7.74.44s6.14 0 7.74-.44a2.62 2.62 0 0 0 1.84-1.85C22 15.19 22 12 22 12s0-3.19-.42-4.81ZM10.1 15.1V8.9l5.36 3.1-5.36 3.1Z"
      />
    </svg>
  )
}

export function SoundCloudMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M3.2 17.6a.8.8 0 0 0 .8-.8v-2.4a.8.8 0 0 0-1.6 0v2.4c0 .44.36.8.8.8Zm2.6.2a.8.8 0 0 0 .8-.8V13a.8.8 0 0 0-1.6 0v4c0 .44.36.8.8.8Zm2.7.1c.44 0 .8-.36.8-.8V11.4a.8.8 0 0 0-1.6 0v5.7c0 .44.36.8.8.8Zm2.8.1c.44 0 .8-.36.8-.8V10.2a.8.8 0 0 0-1.6 0v7c0 .44.36.8.8.8Zm2.9 0c.44 0 .8-.36.8-.8V9.4a.8.8 0 0 0-1.6 0v7.8c0 .44.36.8.8.8Zm2.7 0h3.1a3.1 3.1 0 0 0 .36-6.18 5.02 5.02 0 0 0-9.5-1.6.9.9 0 0 0 .2 1.77.9.9 0 0 0 .86-.6 3.22 3.22 0 0 1 6.1 1.05.9.9 0 0 0 .89.79 1.3 1.3 0 0 1 .09 2.6h-2.2a.8.8 0 0 0 0 1.6Z" />
    </svg>
  )
}

export function AudiusMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 2.6a9.4 9.4 0 1 0 0 18.8 9.4 9.4 0 0 0 0-18.8Zm-3.1 13a1.05 1.05 0 0 1-1.05-1.05v-2.9a1.05 1.05 0 0 1 2.1 0v2.9A1.05 1.05 0 0 1 8.9 15.6Zm3.1 0a1.05 1.05 0 0 1-1.05-1.05V8.1a1.05 1.05 0 0 1 2.1 0v6.45A1.05 1.05 0 0 1 12 15.6Zm3.1 0a1.05 1.05 0 0 1-1.05-1.05v-4.4a1.05 1.05 0 0 1 2.1 0v4.4a1.05 1.05 0 0 1-1.05 1.05Z" />
    </svg>
  )
}

export function SourceMark({ source, className }: { source: MusicSource; className?: string }) {
  if (source === 'youtube') return <YoutubeMark className={cn('h-4 w-4', className)} />
  if (source === 'audius') return <AudiusMark className={cn('h-4 w-4', className)} />
  return <SoundCloudMark className={cn('h-4 w-4', className)} />
}
