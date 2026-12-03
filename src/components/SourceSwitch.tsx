import { motion } from 'framer-motion'
import { SOURCE_LABEL, type MusicSource } from '../types'
import { cn } from '../lib/format'
import { haptic } from '../lib/telegram'
import { SourceMark } from './BrandIcon'

const OPTIONS: MusicSource[] = ['youtube', 'soundcloud']

interface SourceSwitchProps {
  value: MusicSource
  onChange: (source: MusicSource) => void
  className?: string
}

/** Segmented glass control with a sliding active pill. */
export function SourceSwitch({ value, onChange, className }: SourceSwitchProps) {
  return (
    <div
      role="tablist"
      aria-label="Источник музыки"
      className={cn(
        'glass relative grid grid-cols-2 gap-1 rounded-[16px] border border-white/10 p-1',
        className,
      )}
    >
      {OPTIONS.map((source) => {
        const active = value === source
        return (
          <button
            key={source}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => {
              if (active) return
              haptic.selection()
              onChange(source)
            }}
            className={cn(
              'relative z-0 flex h-10 items-center justify-center gap-2 rounded-[12px]',
              'text-[12.5px] font-medium transition-colors duration-200',
              active ? 'text-white' : 'text-white/45 hover:text-white/70',
            )}
          >
            {active && (
              <motion.span
                layoutId="source-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className="absolute inset-0 -z-10 rounded-[12px] border border-white/12 bg-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_24px_-14px_rgba(0,0,0,0.9)]"
              />
            )}
            <SourceMark
              source={source}
              className={cn('h-3.5 w-3.5 transition-opacity', active ? 'opacity-95' : 'opacity-55')}
            />
            <span className="whitespace-nowrap">{SOURCE_LABEL[source]}</span>
          </button>
        )
      })}
    </div>
  )
}
