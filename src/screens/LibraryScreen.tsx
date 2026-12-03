import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Heart, Play } from 'lucide-react'
import { haptic } from '../lib/telegram'
import { useLibrary } from '../state/LibraryContext'
import { usePlayer } from '../state/PlayerContext'
import { LikeButton } from '../components/LikeButton'
import { TrackRow } from '../components/TrackRow'
import { accentOf, plural } from '../components/utils'

interface LibraryScreenProps {
  onGoSearch: () => void
}

export function LibraryScreen({ onGoSearch }: LibraryScreenProps) {
  const { likedTracks, toggleLike } = useLibrary()
  const { current, isPlaying, hasStarted, play, palette } = usePlayer()

  const accent = accentOf(palette)
  const count = likedTracks.length
  const empty = count === 0

  const playAll = () => {
    const first = likedTracks[0]
    if (!first) return
    haptic.impact('medium')
    play(first, likedTracks)
  }

  return (
    <div className="scroll-area fade-bottom h-full px-4 pt-[calc(env(safe-area-inset-top)+18px)]">
      <div className="mx-auto flex min-h-full w-full max-w-[520px] flex-col pb-8">
        <div className="flex shrink-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: accent, boxShadow: `0 0 10px ${accent}` }}
          />
          <span className="eyebrow">Коллекция</span>
        </div>

        <div className="mt-3 flex shrink-0 items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[34px] font-semibold leading-none tracking-[-0.04em] text-white">
              Медиатека
            </h1>
            <p className="mt-2 truncate text-[13px] text-white/40">
              {empty
                ? 'Твоё личное, без лишнего шума'
                : `${count} ${plural(count, ['трек', 'трека', 'треков'])}`}
            </p>
          </div>

          {!empty && (
            <button
              type="button"
              onClick={playAll}
              className="press mb-0.5 flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.07] pl-3 pr-3.5 text-[12.5px] font-medium text-white/85 hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35"
            >
              <Play className="h-3.5 w-3.5" fill="currentColor" strokeWidth={0} />
              Слушать всё
            </button>
          )}
        </div>

        {empty ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-1 flex-col items-center justify-center px-4 pb-12 text-center"
          >
            <div className="relative">
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-[30px] opacity-50 blur-2xl"
                style={{ background: `linear-gradient(140deg, ${palette[0]}, ${palette[1]})` }}
              />
              <div className="glass relative flex h-[104px] w-[104px] items-center justify-center overflow-hidden rounded-[30px] border border-white/12">
                <span
                  aria-hidden="true"
                  className="absolute inset-0 opacity-25"
                  style={{
                    background: `radial-gradient(120% 100% at 30% 0%, ${palette[0]}, transparent 70%)`,
                  }}
                />
                <Heart className="relative h-8 w-8 text-white/45" strokeWidth={1.4} />
              </div>
            </div>

            <p className="mt-6 text-[17px] font-medium tracking-[-0.01em] text-white/90">
              Здесь пока пусто
            </p>
            <p className="mt-2 max-w-[240px] text-[12.5px] leading-relaxed text-white/40">
              Лайкай треки в поиске — они соберутся здесь в твою коллекцию.
            </p>

            <button
              type="button"
              onClick={() => {
                haptic.tap()
                onGoSearch()
              }}
              className="press mt-6 flex h-12 items-center gap-2 rounded-full bg-white px-5 text-[13.5px] font-semibold text-black shadow-[0_18px_40px_-18px_rgba(255,255,255,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050506]"
            >
              Найти музыку
              <ArrowRight className="h-4 w-4" strokeWidth={2.4} />
            </button>
          </motion.div>
        ) : (
          <div className="mt-5 flex flex-col">
            <AnimatePresence initial={false}>
              {likedTracks.map((track, index) => (
                <motion.div
                  key={track.id}
                  layout
                  initial={false}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <TrackRow
                    track={track}
                    index={index}
                    active={hasStarted && track.id === current.id}
                    playing={isPlaying}
                    accent={accent}
                    onSelect={() => {
                      haptic.tap()
                      play(track, likedTracks)
                    }}
                    trailing={
                      <LikeButton
                        liked
                        palette={palette}
                        label={`Убрать «${track.title}» из медиатеки`}
                        onToggle={() => toggleLike(track)}
                      />
                    }
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  )
}
