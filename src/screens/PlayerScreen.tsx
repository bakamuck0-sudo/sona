import { useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from 'framer-motion'
import { Check, Loader2, Pause, Play, Share2, SkipBack, SkipForward } from 'lucide-react'
import { haptic } from '../lib/telegram'
import { usePlayer } from '../state/PlayerContext'
import { useLibrary } from '../state/LibraryContext'
import { Cover } from '../components/Cover'
import { IconButton } from '../components/IconButton'
import { LikeButton } from '../components/LikeButton'
import { ProgressBar } from '../components/ProgressBar'
import { SourceBadge } from '../components/SourceBadge'
import { YouTubeStage } from '../components/YouTubeStage'
import { accentOf } from '../components/utils'

export function PlayerScreen() {
  const {
    current,
    isPlaying,
    isLive,
    isProxy,
    position,
    duration,
    progress,
    palette,
    audioError,
    isBuffering,
    toggle,
    next,
    prev,
    seek,
  } = usePlayer()
  const { isLiked, toggleLike } = useLibrary()
  const reduceMotion = useReducedMotion()

  const [shared, setShared] = useState(false)
  const [coverSize, setCoverSize] = useState(0)
  const stageRef = useRef<HTMLDivElement>(null)
  const accent = accentOf(palette)
  const liked = isLiked(current.id)

  // The cover takes whatever square fits between the header and the controls,
  // so prev/play/next never fall below the fold on short phones.
  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const measure = () => {
      const { width, height } = stage.getBoundingClientRect()
      setCoverSize(Math.max(120, Math.min(width, height, 332)))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [])

  const handleShare = async () => {
    haptic.tap()
    const text = `${current.title} — ${current.artist}`
    const url = current.permalink
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share(url ? { title: current.title, text, url } : { title: current.title, text })
        return
      }
      await navigator.clipboard.writeText(url ?? text)
      setShared(true)
      window.setTimeout(() => setShared(false), 1800)
    } catch {
      /* the user cancelled the share sheet — nothing to do */
    }
  }

  const handleSwipe = (info: PanInfo) => {
    const { offset, velocity } = info
    if (offset.x < -58 || velocity.x < -420) {
      haptic.impact('light')
      next()
    } else if (offset.x > 58 || velocity.x > 420) {
      haptic.impact('light')
      prev()
    }
  }

  return (
    <div className="scroll-area h-full px-5 pt-[calc(env(safe-area-inset-top)+14px)] [@media(max-height:700px)]:pt-[calc(env(safe-area-inset-top)+8px)]">
      <div className="mx-auto flex min-h-full w-full max-w-[520px] flex-col gap-3 pb-3 [@media(max-height:700px)]:gap-2 [@media(max-height:700px)]:pb-0">
        <div className="flex shrink-0 items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: accent, boxShadow: `0 0 10px ${accent}` }}
            />
            <span className="eyebrow">Сейчас играет</span>
          </div>

          <div className="relative">
            <IconButton
              label={shared ? 'Скопировано' : 'Поделиться треком'}
              onClick={() => void handleShare()}
              className="-mr-3 h-11 w-11 text-white/45"
            >
              {shared ? (
                <Check className="h-[17px] w-[17px]" strokeWidth={2.2} />
              ) : (
                <Share2 className="h-[17px] w-[17px]" strokeWidth={1.8} />
              )}
            </IconButton>
            <AnimatePresence>
              {shared && (
                <motion.span
                  initial={{ opacity: 0, x: 6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 6 }}
                  transition={{ duration: 0.18 }}
                  className="pointer-events-none absolute right-full top-1/2 mr-1 -translate-y-1/2 whitespace-nowrap rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-medium text-white/75"
                >
                  Скопировано
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div
          ref={stageRef}
          className="relative flex min-h-[132px] min-w-0 flex-1 items-center justify-center"
        >
          {isLive && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-[28px]"
            >
              <img
                src={current.cover}
                alt=""
                className="h-full w-full scale-110 object-cover opacity-20 blur-3xl"
              />
              <div className="absolute inset-0 bg-[#050506]/55" />
            </div>
          )}
          {isLive ? (
            <div className="relative w-full max-w-[430px] [@media(max-height:700px)]:max-w-[260px]">
              <div aria-hidden="true" className="pointer-events-none absolute -inset-5 -z-10">
                <div
                  className="absolute inset-x-8 bottom-0 top-6 rounded-full opacity-55 blur-[64px]"
                  style={{ backgroundColor: palette[0], transition: 'background-color 900ms linear' }}
                />
                <div
                  className="absolute bottom-2 right-0 h-[58%] w-[58%] rounded-full opacity-45 blur-[64px]"
                  style={{ backgroundColor: palette[1], transition: 'background-color 900ms linear' }}
                />
              </div>
              <div className="relative aspect-video w-full overflow-hidden rounded-[22px] bg-black shadow-[0_30px_70px_-26px_rgba(0,0,0,0.95)]">
                <YouTubeStage track={current} />
              </div>
            </div>
          ) : (
            <div
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{ width: coverSize, height: coverSize }}
            >
              <div aria-hidden="true" className="pointer-events-none absolute -inset-6 -z-10">
                <div
                  className="absolute inset-x-5 bottom-0 top-8 rounded-full opacity-55 blur-[64px]"
                  style={{ backgroundColor: palette[0], transition: 'background-color 900ms linear' }}
                />
                <div
                  className="absolute bottom-2 right-0 h-[58%] w-[58%] rounded-full opacity-45 blur-[64px]"
                  style={{ backgroundColor: palette[1], transition: 'background-color 900ms linear' }}
                />
              </div>

              <motion.div
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.18}
                dragDirectionLock
                onDragEnd={(_event, info) => handleSwipe(info)}
                className="relative h-full w-full"
                style={{ touchAction: 'pan-y' }}
              >
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.div
                    key={current.id}
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 1.04 }}
                    transition={{ duration: reduceMotion ? 0 : 0.4, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full w-full"
                  >
                    <Cover
                      track={current}
                      className="h-full w-full rounded-[26px] shadow-[0_30px_70px_-26px_rgba(0,0,0,0.95)]"
                    />
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col gap-3 [@media(max-height:700px)]:gap-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="truncate text-[26px] font-semibold leading-[1.15] tracking-[-0.03em] text-white [@media(max-height:700px)]:text-[22px]">
                {current.title}
              </h1>
              <p className="mt-1 truncate text-[14.5px] text-white/55">{current.artist}</p>
              <div className="mt-2 flex items-center gap-2">
                <SourceBadge source={current.source} />
                {current.demo && (
                  <span className="shrink-0 rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/45">
                    Демо
                  </span>
                )}
                {current.album && (
                  <span className="min-w-0 truncate text-[11px] text-white/30">
                    {current.album}
                    {current.year > 0 ? ` · ${current.year}` : ''}
                  </span>
                )}
              </div>
              {audioError && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <p className="text-[11px] leading-snug text-rose-300/80">
                    {isProxy
                      ? 'Локальный yt-dlp не отдал аудио. Проверь сервер и cookies.'
                      : audioError}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      haptic.tap()
                      next()
                    }}
                    className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[10.5px] font-medium text-white/65"
                  >
                    Пропустить
                  </button>
                </div>
              )}
            </div>
            <LikeButton
              liked={liked}
              palette={palette}
              onToggle={() => toggleLike(current)}
              className="-mr-2 mt-0.5 shrink-0"
            />
          </div>

          <ProgressBar
            position={position}
            duration={duration}
            progress={progress}
            palette={palette}
            onSeek={seek}
          />

          <div className="flex items-center justify-between px-1">
            <IconButton
              label="Предыдущий трек"
              onClick={() => {
                haptic.impact('light')
                prev()
              }}
              className="h-[52px] w-[52px] [@media(max-height:700px)]:h-[44px] [@media(max-height:700px)]:w-[44px]"
            >
              <SkipBack className="h-[22px] w-[22px]" fill="currentColor" strokeWidth={0} />
            </IconButton>

            <motion.button
              type="button"
              aria-label={isBuffering && isPlaying ? 'Загрузка трека' : isPlaying ? 'Пауза' : 'Воспроизвести'}
              onClick={() => {
                haptic.impact('medium')
                toggle()
              }}
              whileTap={{ scale: 0.94 }}
              className="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-white text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050506] [@media(max-height:700px)]:h-[56px] [@media(max-height:700px)]:w-[56px]"
              style={{
                boxShadow: `0 20px 46px -18px ${accent}aa, 0 10px 24px -12px rgba(0,0,0,0.8)`,
              }}
            >
              <AnimatePresence initial={false} mode="wait">
                <motion.span
                  key={isBuffering && isPlaying ? 'loading' : isPlaying ? 'pause' : 'play'}
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={{ duration: 0.13 }}
                  className="flex items-center justify-center"
                >
                  {isBuffering && isPlaying ? (
                    <Loader2 className="h-[26px] w-[26px] animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="h-[26px] w-[26px]" fill="currentColor" strokeWidth={0} />
                  ) : (
                    <Play
                      className="ml-[2px] h-[26px] w-[26px]"
                      fill="currentColor"
                      strokeWidth={0}
                    />
                  )}
                </motion.span>
              </AnimatePresence>
            </motion.button>

            <IconButton
              label="Следующий трек"
              onClick={() => {
                haptic.impact('light')
                next()
              }}
              className="h-[52px] w-[52px] [@media(max-height:700px)]:h-[44px] [@media(max-height:700px)]:w-[44px]"
            >
              <SkipForward className="h-[22px] w-[22px]" fill="currentColor" strokeWidth={0} />
            </IconButton>
          </div>
        </div>
      </div>
    </div>
  )
}
