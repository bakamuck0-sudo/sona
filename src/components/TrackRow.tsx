import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { cn, formatTime } from '../lib/format'
import type { Track } from '../types'
import { Cover } from './Cover'
import { Equalizer } from './Equalizer'

interface TrackRowProps {
  track: Track
  active: boolean
  playing: boolean
  accent: string
  onSelect: () => void
  index?: number
  trailing?: ReactNode
  className?: string
}

/**
 * A row is a stretched button underneath the content, so the trailing slot
 * (a heart, for example) can be a real nested control without invalid markup.
 */
export function TrackRow({
  track,
  active,
  playing,
  accent,
  onSelect,
  index = 0,
  trailing,
  className,
}: TrackRowProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        ease: [0.22, 1, 0.36, 1],
        delay: Math.min(index * 0.035, 0.28),
      }}
      className={cn('relative isolate', className)}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-label={`Слушать ${track.title} — ${track.artist}`}
        className={cn(
          'absolute inset-0 z-0 rounded-[18px] transition-colors duration-200',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35',
          active ? 'bg-white/[0.07]' : 'hover:bg-white/[0.045] active:bg-white/[0.08]',
        )}
      />

      <div className="pointer-events-none relative z-10 flex items-center gap-3 px-2 py-2">
        <div className="relative">
          <Cover
            track={track}
            className={cn(
              'h-[54px] w-[54px] rounded-[16px] shadow-[0_10px_24px_-14px_rgba(0,0,0,0.9)]',
              active && 'ring-1 ring-white/20',
            )}
          />
        </div>

        <div className="min-w-0 flex-1">
          <p
            className={cn(
              'truncate text-[14.5px] leading-tight tracking-[-0.01em]',
              active ? 'font-medium text-white' : 'font-normal text-white/90',
            )}
          >
            {track.title}
          </p>
          <p className="mt-[3px] truncate text-[12px] text-white/45">{track.artist}</p>
        </div>

        <div className="pointer-events-auto flex shrink-0 items-center justify-end pl-1">
          {trailing ?? (
            <div className="flex h-9 min-w-9 items-center justify-end pr-1">
              {active ? (
                <Equalizer playing={playing} color={accent} />
              ) : (
                <span className="text-[11.5px] tabular-nums text-white/35">
                  {formatTime(track.duration)}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  )
}
