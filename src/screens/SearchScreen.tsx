import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AudioLines, RefreshCw, Search, X } from 'lucide-react'
import { warmTrack } from '../lib/ytdlp'
import { haptic } from '../lib/telegram'
import { useAudiusSearch } from '../hooks/useAudiusSearch'
import { useYouTubeSearch } from '../hooks/useYouTubeSearch'
import { usePlayer } from '../state/PlayerContext'
import type { MusicSource } from '../types'
import { SourceSwitch } from '../components/SourceSwitch'
import { TrackRow } from '../components/TrackRow'
import { accentOf, plural } from '../components/utils'

interface SearchScreenProps {
  onOpenPlayer: () => void
}

const SUGGESTIONS = ['M83', 'The Weeknd', 'Кино', 'Daft Punk']

export function SearchScreen({ onOpenPlayer }: SearchScreenProps) {
  const [query, setQuery] = useState('')
  const [source, setSource] = useState<MusicSource>('youtube')

  const isYouTube = source === 'youtube'
  const isAudius = source === 'audius'

  const youtube = useYouTubeSearch(query, isYouTube)
  const audius = useAudiusSearch(query, isAudius)

  const results = isYouTube ? youtube.results : audius.results
  const loading = isYouTube ? youtube.loading : audius.loading
  const error = isYouTube ? youtube.error : audius.error
  const retry = isYouTube ? youtube.retry : audius.retry

  const { current, isPlaying, hasStarted, play, palette } = usePlayer()

  const accent = accentOf(palette)
  const trimmed = query.trim()
  const ready = trimmed.length >= 2
  const heading = error
    ? 'Не получилось'
    : !ready
      ? isYouTube
        ? 'С чего начать'
        : 'Популярное на Audius'
      : 'Результаты'
  const counter = `${results.length} ${plural(results.length, ['трек', 'трека', 'треков'])}`

  const skeletons = useMemo(() => Array.from({ length: 6 }, (_, index) => index), [])

  // Warm the first result so the first tap starts almost instantly.
  useEffect(() => {
    if (!isYouTube || results.length === 0) return
    const first = results[0]
    if (!first.videoId) return
    const timer = window.setTimeout(() => warmTrack(first.videoId!), 1200)
    return () => window.clearTimeout(timer)
  }, [isYouTube, results])

  const handleSelect = (trackId: string) => {
    const track = results.find((item) => item.id === trackId)
    if (!track) return
    haptic.tap()
    play(track, results)
    onOpenPlayer()
  }

  const reset = () => {
    haptic.tap()
    setQuery('')
  }

  return (
    <div className="scroll-area fade-bottom h-full px-4 pt-[calc(env(safe-area-inset-top)+18px)]">
      <div className="mx-auto w-full max-w-[520px] pb-8">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: accent, boxShadow: `0 0 10px ${accent}` }}
          />
          <span className="eyebrow">Sona</span>
        </div>

        <h1 className="mt-3 text-[34px] font-semibold leading-none tracking-[-0.04em] text-white">
          Поиск
        </h1>
        <p className="mt-2 text-[13px] text-white/40">Найди трек под настроение</p>

        <div className="glass mt-5 flex h-[52px] items-center gap-2.5 rounded-[17px] border border-white/10 px-3.5 transition-colors duration-200 focus-within:border-white/20 focus-within:ring-1 focus-within:ring-white/10">
          <Search className="h-[18px] w-[18px] shrink-0 text-white/35" strokeWidth={2} />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Поиск музыки"
            placeholder={isYouTube ? 'Что включим? Трек или артист' : 'Трек, артист или жанр'}
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="min-w-0 flex-1 select-text bg-transparent text-[15px] text-white placeholder:text-white/30 focus-visible:outline-none"
          />
          <AnimatePresence initial={false}>
            {query.length > 0 && (
              <motion.button
                key="clear"
                type="button"
                aria-label="Очистить поиск"
                initial={{ opacity: 0, scale: 0.75 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.75 }}
                transition={{ duration: 0.16 }}
                onClick={reset}
                className="relative -mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/60 after:absolute after:-inset-2 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2.5} />
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        <SourceSwitch value={source} onChange={setSource} className="mt-3" />

        <p className="mt-2 px-1 text-[10.5px] leading-relaxed text-white/30">
          {isYouTube
            ? 'Живой поиск по YouTube · воспроизведение через официальный плеер'
            : 'Открытый каталог Audius · полные треки, без ключей'}
        </p>

        <div className="mb-2 mt-5 flex items-baseline justify-between px-1">
          <h2 className="text-[14px] font-medium tracking-[-0.01em] text-white/85">{heading}</h2>
          <span className="text-[11.5px] tabular-nums text-white/35">
            {loading ? 'Ищем…' : error ? '' : results.length > 0 ? counter : ''}
          </span>
        </div>

        {error ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="glass mt-2 flex flex-col items-center rounded-[22px] border border-white/10 px-6 py-8 text-center"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-[20px] bg-white/[0.06]">
              <AudioLines className="h-6 w-6 text-white/35" strokeWidth={1.6} />
            </div>
            <p className="mt-4 text-[14px] font-medium text-white/90">{error}</p>
            <p className="mt-2 max-w-[260px] text-[12px] leading-relaxed text-white/40">
              {isYouTube
                ? 'Поиск идёт через публичные Piped-инстансы — они иногда перегружены.'
                : 'Открытый API Audius иногда отвечает медленно. Попробуй ещё раз.'}
            </p>
            <button
              type="button"
              onClick={() => {
                haptic.tap()
                retry()
              }}
              className="press mt-4 flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.08] px-4 py-2 text-[12.5px] font-medium text-white/80 hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Повторить
            </button>
          </motion.div>
        ) : loading ? (
          <div className="flex flex-col gap-0.5" aria-hidden="true">
            {skeletons.map((index) => (
              <div key={index} className="flex items-center gap-3 px-2 py-2">
                <div
                  className="soft-pulse h-[54px] w-[54px] rounded-[16px] bg-white/[0.07]"
                  style={{ animationDelay: `${index * 0.09}s` }}
                />
                <div className="flex-1">
                  <div
                    className="soft-pulse h-3 rounded-full bg-white/[0.08]"
                    style={{ width: `${58 - index * 4}%`, animationDelay: `${index * 0.09}s` }}
                  />
                  <div
                    className="soft-pulse mt-2.5 h-2.5 rounded-full bg-white/[0.05]"
                    style={{ width: `${34 - index * 2}%`, animationDelay: `${index * 0.09}s` }}
                  />
                </div>
                <div
                  className="soft-pulse h-2.5 w-7 rounded-full bg-white/[0.05]"
                  style={{ animationDelay: `${index * 0.09}s` }}
                />
              </div>
            ))}
          </div>
        ) : isYouTube && !ready ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6 px-1"
          >
            <p className="max-w-[280px] text-[12.5px] leading-relaxed text-white/40">
              Введи хотя бы два символа. Поиск идёт по YouTube, а играет официальный
              встроенный плеер.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => {
                    haptic.tap()
                    setQuery(suggestion)
                  }}
                  className="press rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-2 text-[12px] font-medium text-white/70 hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </motion.div>
        ) : results.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="mt-10 flex flex-col items-center px-6 text-center"
          >
            <div className="glass flex h-20 w-20 items-center justify-center rounded-[26px] border border-white/10">
              <AudioLines className="h-7 w-7 text-white/30" strokeWidth={1.6} />
            </div>
            <p className="mt-5 text-[15px] font-medium text-white/90">Ничего не найдено</p>
            <p className="mt-2 max-w-[260px] text-[12.5px] leading-relaxed text-white/40">
              Попробуй другое название или переключи источник — библиотеки у сервисов разные.
            </p>
            <button
              type="button"
              onClick={reset}
              className="press mt-5 rounded-full border border-white/12 bg-white/[0.06] px-4 py-2 text-[12.5px] font-medium text-white/75 hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35"
            >
              Сбросить запрос
            </button>
          </motion.div>
        ) : (
          <div className="flex flex-col gap-0.5">
            {results.map((track, index) => (
              <TrackRow
                key={track.id}
                track={track}
                index={index}
                active={hasStarted && track.id === current.id}
                playing={isPlaying}
                accent={accent}
                onSelect={() => handleSelect(track.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
