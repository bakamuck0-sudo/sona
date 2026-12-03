import { useEffect, useRef, useState } from 'react'
import { ExternalLink, SkipForward } from 'lucide-react'
import { haptic } from '../lib/telegram'
import { createYouTubePlayer } from '../lib/youtubePlayer'
import { usePlayer } from '../state/PlayerContext'
import type { Track } from '../types'

interface YouTubeStageProps {
  track: Track
}

function errorCopy(code: number): string {
  if (code === 101 || code === 150) return 'Автор запретил встраивание этого видео'
  if (code === 100) return 'Видео удалено или скрыто'
  if (code === 153) return 'YouTube не принял запрос из этого окна'
  return 'Видео сейчас недоступно'
}

/**
 * Visible official YouTube player. Playback is driven by the player's own
 * events; the app only mirrors state and seeks through the registered handle.
 */
export function YouTubeStage({ track }: YouTubeStageProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<YTPlayer | null>(null)
  const playingRef = useRef(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<number | null>(null)

  const {
    isPlaying,
    registerYouTube,
    reportPosition,
    reportDuration,
    reportState,
    reportEnded,
    next,
  } = usePlayer()

  useEffect(() => {
    playingRef.current = isPlaying
  }, [isPlaying])

  // Create the player once per mounted stage.
  useEffect(() => {
    const host = hostRef.current
    const videoId = track.videoId
    if (!host || !videoId) return

    let cancelled = false
    setReady(false)
    setError(null)

    void createYouTubePlayer(host, {
      videoId,
      onReady: (player) => {
        if (cancelled) return
        playerRef.current = player
        setReady(true)
        reportDuration(player.getDuration())
        registerYouTube({
          play: () => player.playVideo(),
          pause: () => player.pauseVideo(),
          seek: (seconds) => player.seekTo(seconds, true),
        })
        if (playingRef.current) {
          player.playVideo()
          window.setTimeout(() => {
            if (cancelled || playerRef.current !== player) return
            const state = player.getPlayerState()
            // Autoplay was blocked (unstarted/cued/paused) — show the play button.
            if (state !== 1 && state !== 3) reportState(false)
          }, 2600)
        }
      },
      onStateChange: (state) => {
        if (cancelled) return
        if (state === 1) {
          reportState(true)
          reportDuration(playerRef.current?.getDuration() ?? 0)
        } else if (state === 2) {
          reportState(false)
        } else if (state === 0) {
          reportState(false)
          reportEnded()
        }
      },
      onError: (code) => {
        if (cancelled) return
        setError(code)
        reportState(false)
      },
    }).then((player) => {
      // The stage may have unmounted while the API was loading.
      if (cancelled) player.destroy()
    }).catch(() => {
      if (!cancelled) {
        setError(-1)
        reportState(false)
      }
    })

    return () => {
      cancelled = true
      registerYouTube(null)
      playerRef.current?.destroy()
      playerRef.current = null
    }
    // The stage is mounted for the lifetime of a live track; id changes are
    // handled by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Swap the video without tearing the iframe down.
  useEffect(() => {
    const player = playerRef.current
    const videoId = track.videoId
    if (!player || !videoId) return
    setError(null)
    if (playingRef.current) {
      player.loadVideoById(videoId)
      player.playVideo()
    } else {
      player.cueVideoById(videoId)
    }
  }, [track.videoId])

  // Keep the player in sync with the app's play/pause state.
  useEffect(() => {
    const player = playerRef.current
    if (!player || !ready) return
    if (isPlaying) player.playVideo()
    else player.pauseVideo()
  }, [isPlaying, ready])

  // Mirror playback position into the app state.
  useEffect(() => {
    if (!ready) return
    const id = window.setInterval(() => {
      const player = playerRef.current
      if (!player) return
      reportPosition(player.getCurrentTime())
      reportDuration(player.getDuration())
    }, 250)
    return () => window.clearInterval(id)
  }, [ready, reportPosition, reportDuration])

  return (
    <div className="relative h-full w-full overflow-hidden bg-black [&>iframe]:absolute [&>iframe]:inset-0 [&>iframe]:h-full [&>iframe]:w-full">
      <div ref={hostRef} className="h-full w-full" />

      {!ready && error === null && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/50">
          <span className="text-[12px] text-white/55">Загружаем YouTube…</span>
        </div>
      )}

      {error !== null && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#0b0b0d]/95 px-5 text-center">
          <p className="text-[13px] font-medium text-white/85">{errorCopy(error)}</p>
          <p className="text-[11px] text-white/40">Код {error}</p>
          {track.permalink && (
            <a
              href={track.permalink}
              target="_blank"
              rel="noreferrer"
              className="mt-1 flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.08] px-3.5 py-2 text-[12px] font-medium text-white/80"
            >
              Открыть на YouTube
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          <button
            type="button"
            onClick={() => {
              haptic.tap()
              next()
            }}
            className="press flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[12px] font-semibold text-black"
          >
            Пропустить
            <SkipForward className="h-3.5 w-3.5" fill="currentColor" strokeWidth={0} />
          </button>
        </div>
      )}
    </div>
  )
}
