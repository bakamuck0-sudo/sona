import { motion } from 'framer-motion'
import { Loader2, Pause, Play } from 'lucide-react'
import { haptic } from '../lib/telegram'
import { usePlayer } from '../state/PlayerContext'
import { Cover } from './Cover'
import { MarqueeText } from './MarqueeText'
import { accentOf } from './utils'

interface MiniPlayerProps {
  onOpen: () => void
}

export function MiniPlayer({ onOpen }: MiniPlayerProps) {
  const { current, isPlaying, isBuffering, progress, palette, toggle } = usePlayer()
  const accent = accentOf(palette)

  return (
    <motion.div
      initial={{ y: 18, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 10, opacity: 0, height: 0, paddingBottom: 0 }}
      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
      className="overflow-hidden px-4 pb-2"
    >
      <div className="glass relative mx-auto w-full max-w-[520px] overflow-hidden rounded-[20px] border border-white/10">
        <button
          type="button"
          onClick={() => {
            haptic.tap()
            onOpen()
          }}
          aria-label={`Открыть плеер: ${current.title}`}
          className="flex w-full items-center gap-3 py-2 pl-2 pr-[60px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
        >
          <Cover track={current} className="h-11 w-11 rounded-[13px]" />
          <div className="min-w-0 flex-1">
            <MarqueeText
              text={current.title}
              className="text-[13px] font-medium leading-tight text-white/95"
            />
            <p className="mt-[3px] truncate text-[11px] leading-none text-white/45">
              {current.artist}
            </p>
          </div>
        </button>

        <button
          type="button"
          aria-label={isBuffering && isPlaying ? 'Загрузка трека' : isPlaying ? 'Пауза' : 'Воспроизвести'}
          onClick={() => {
            haptic.tap()
            toggle()
          }}
          className="press absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/[0.1] text-white hover:bg-white/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          {isBuffering && isPlaying ? (
            <Loader2 className="h-[17px] w-[17px] animate-spin" />
          ) : isPlaying ? (
            <Pause className="h-[17px] w-[17px]" fill="currentColor" strokeWidth={0} />
          ) : (
            <Play className="ml-[1px] h-[17px] w-[17px]" fill="currentColor" strokeWidth={0} />
          )}
        </button>

        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-white/[0.08]">
          <div
            className="h-full transition-[width] duration-200 ease-linear"
            style={{
              width: `${progress * 100}%`,
              backgroundImage: `linear-gradient(90deg, ${accent}, ${palette[1]})`,
            }}
          />
        </div>
      </div>
    </motion.div>
  )
}
