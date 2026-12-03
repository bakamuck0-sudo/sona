import { motion } from 'framer-motion'
import { cn } from '../lib/format'
import { usePlayer } from '../state/PlayerContext'
import { TABS, type TabId } from './nav'
import { withAlpha } from './utils'

interface TabBarProps {
  active: TabId
  onChange: (tab: TabId) => void
}

export function TabBar({ active, onChange }: TabBarProps) {
  const { palette, isPlaying } = usePlayer()

  return (
    <nav aria-label="Основная навигация" className="px-4 pt-2">
      <div className="glass mx-auto flex w-full max-w-[520px] items-stretch gap-1 rounded-[24px] border border-white/10 p-1.5">
        {TABS.map((tab) => {
          const selected = tab.id === active
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={selected ? 'page' : undefined}
              onClick={() => onChange(tab.id)}
              className="press relative flex h-[54px] flex-1 flex-col items-center justify-center gap-[3px] rounded-[19px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35"
            >
              {selected && (
                <motion.span
                  layoutId="tab-pill"
                  aria-hidden="true"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-[19px] border border-white/10"
                  style={{
                    background: `linear-gradient(140deg, ${withAlpha(palette[0], 0.3)}, ${withAlpha(
                      palette[1],
                      0.12,
                    )})`,
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.09)',
                  }}
                />
              )}
              <Icon
                strokeWidth={selected ? 2 : 1.8}
                className={cn(
                  'relative z-10 h-[19px] w-[19px] transition-colors duration-200',
                  selected ? 'text-white' : 'text-white/40',
                  tab.id === 'player' && isPlaying && 'spin-slow',
                )}
              />
              <span
                className={cn(
                  'relative z-10 text-[10px] font-medium tracking-[0.02em] transition-colors duration-200',
                  selected ? 'text-white' : 'text-white/38',
                )}
              >
                {tab.label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
