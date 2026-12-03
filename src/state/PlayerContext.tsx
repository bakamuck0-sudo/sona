import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { tracks } from '../data/tracks'
import { audiusStreamUrl } from '../lib/audius'
import { clamp } from '../lib/format'
import { extractPalette, type Palette } from '../lib/palette'
import { warmTrack, ytdlpEnabled, ytdlpStreamUrl } from '../lib/ytdlp'
import type { Track } from '../types'

export interface YouTubeControls {
  play: () => void
  pause: () => void
  seek: (seconds: number) => void
}

interface PlayerApi {
  current: Track
  queue: Track[]
  isPlaying: boolean
  /** True once playback has been started at least once (even if paused at 0:00). */
  hasStarted: boolean
  /** Current track is played by the official YouTube IFrame player. */
  isLive: boolean
  /** Current track is streamed from Audius through an <audio> element. */
  isAudius: boolean
  /** Current YouTube track is played through the optional local yt-dlp bridge. */
  isProxy: boolean
  /** Elapsed seconds. */
  position: number
  /** Track length in seconds. */
  duration: number
  /** 0..1 */
  progress: number
  /** Accent colors derived from the current cover. */
  palette: Palette
  audioError: string | null
  /** The audio stream is resolving/buffering. */
  isBuffering: boolean
  play: (track: Track, queue?: Track[]) => void
  toggle: () => void
  next: () => void
  prev: () => void
  seek: (seconds: number) => void
  registerYouTube: (controls: YouTubeControls | null) => void
  reportPosition: (seconds: number) => void
  reportDuration: (seconds: number) => void
  reportState: (playing: boolean) => void
  reportEnded: () => void
}

const PlayerContext = createContext<PlayerApi | null>(null)

const FALLBACK_PALETTE: Palette = ['#3a2d63', '#8f4a4a', '#2a3d5c']

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<Track[]>(tracks)
  const [current, setCurrent] = useState<Track>(tracks[0])
  const [isPlaying, setIsPlaying] = useState(false)
  const [hasStarted, setHasStarted] = useState(false)
  const [position, setPosition] = useState(0)
  const [liveDuration, setLiveDuration] = useState(0)
  const [audioError, setAudioError] = useState<string | null>(null)
  const [isBuffering, setIsBuffering] = useState(false)
  const [palette, setPalette] = useState<Palette>(tracks[0]?.palette ?? FALLBACK_PALETTE)

  const positionRef = useRef(0)
  const controlsRef = useRef<YouTubeControls | null>(null)
  const nextRef = useRef<() => void>(() => {})
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const audioActiveRef = useRef(false)
  const lastTimeRef = useRef(0)
  const manualSeekRef = useRef(false)

  const isProxy = Boolean(current.videoId) && ytdlpEnabled
  const isLive = Boolean(current.videoId) && !isProxy
  const isAudius = Boolean(current.audiusId)
  const duration =
    isLive || isAudius || isProxy
      ? liveDuration > 0
        ? liveDuration
        : current.duration
      : current.duration
  const progress = duration > 0 ? clamp(position / duration, 0, 1) : 0

  const setPositionSafe = useCallback((value: number) => {
    positionRef.current = value
    setPosition(value)
  }, [])

  const markManualSeek = useCallback(() => {
    manualSeekRef.current = true
    window.setTimeout(() => {
      manualSeekRef.current = false
    }, 1500)
  }, [])

  const applyTrack = useCallback(
    (track: Track) => {
      setCurrent(track)
      setPositionSafe(0)
      setLiveDuration(0)
      setAudioError(null)
      setIsPlaying(true)
      setHasStarted(true)
      const streamUrl = track.audiusId
        ? audiusStreamUrl(track.audiusId)
        : track.videoId && ytdlpEnabled
          ? ytdlpStreamUrl(track.videoId)
          : null
      audioActiveRef.current = Boolean(streamUrl)
      lastTimeRef.current = 0

      const audio = audioRef.current
      if (!audio) return

      if (streamUrl) {
        audio.pause()
        audio.src = streamUrl
        try {
          audio.currentTime = 0
        } catch {
          /* metadata is not loaded yet */
        }
        setIsBuffering(true)
        void audio.play().catch(() => {
          setIsPlaying(false)
          setIsBuffering(false)
        })
      } else {
        setIsBuffering(false)
        audio.pause()
        audio.removeAttribute('src')
        audio.load()
      }
    },
    [setPositionSafe],
  )

  const play = useCallback(
    (track: Track, list?: Track[]) => {
      setQueue(list && list.length > 0 ? list : tracks)
      applyTrack(track)
    },
    [applyTrack],
  )

  const toggle = useCallback(() => {
    setHasStarted(true)

    if (isLive) {
      // Call the player synchronously inside the tap so mobile WebViews treat
      // it as a user gesture instead of blocking autoplay.
      if (isPlaying) controlsRef.current?.pause()
      else controlsRef.current?.play()
      setIsPlaying((value) => !value)
      return
    }

    if (isAudius || isProxy) {
      const audio = audioRef.current
      if (!audio) return
      if (isPlaying) {
        audio.pause()
        setIsPlaying(false)
      } else {
        if (!audio.src) {
          if (current.audiusId) audio.src = audiusStreamUrl(current.audiusId)
          else if (current.videoId && ytdlpEnabled) audio.src = ytdlpStreamUrl(current.videoId)
        }
        void audio
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false))
      }
      return
    }

    setIsPlaying((value) => !value)
  }, [isLive, isAudius, isProxy, isPlaying, current.audiusId, current.videoId])

  const advance = useCallback(
    (direction: 1 | -1) => {
      const list = queue.length > 0 ? queue : tracks
      const index = list.findIndex((track) => track.id === current.id)
      const nextIndex = index === -1 ? 0 : (index + direction + list.length) % list.length
      const nextTrack = list[nextIndex]
      if (!nextTrack) return
      applyTrack(nextTrack)
    },
    [queue, current.id, applyTrack],
  )

  const next = useCallback(() => advance(1), [advance])

  const prev = useCallback(() => {
    // Apple Music behavior: restart the track first, then go back.
    if (positionRef.current > 3) {
      setPositionSafe(0)
      if (isLive) controlsRef.current?.seek(0)
      if (isAudius || isProxy) {
        markManualSeek()
        const audio = audioRef.current
        if (audio) audio.currentTime = 0
      }
      return
    }
    advance(-1)
  }, [advance, isLive, isAudius, isProxy, markManualSeek, setPositionSafe])

  const seek = useCallback(
    (seconds: number) => {
      const target = clamp(seconds, 0, duration)
      setPositionSafe(target)
      if (isLive) controlsRef.current?.seek(target)
      if (isAudius || isProxy) {
        markManualSeek()
        const audio = audioRef.current
        if (audio && audio.readyState > 0) audio.currentTime = target
      }
    },
    [duration, isLive, isAudius, isProxy, markManualSeek, setPositionSafe],
  )

  const registerYouTube = useCallback((controls: YouTubeControls | null) => {
    controlsRef.current = controls
  }, [])

  const reportPosition = useCallback(
    (seconds: number) => {
      if (Number.isFinite(seconds) && seconds >= 0) setPositionSafe(seconds)
    },
    [setPositionSafe],
  )

  const reportDuration = useCallback((seconds: number) => {
    if (Number.isFinite(seconds) && seconds > 0) setLiveDuration(seconds)
  }, [])

  const reportState = useCallback((playing: boolean) => {
    setIsPlaying(playing)
    if (playing) setHasStarted(true)
  }, [])

  const reportEnded = useCallback(() => {
    nextRef.current()
  }, [])

  useEffect(() => {
    nextRef.current = next
  }, [next])

  // One shared <audio> element for Audius streams.
  useEffect(() => {
    const audio = new Audio()
    audio.preload = 'metadata'
    // iOS closes the audio session when a track ends naturally in the
    // background. Looping avoids the natural end; the wrap is detected below.
    audio.loop = true

    const onTime = () => {
      if (!audioActiveRef.current) return
      const time = audio.currentTime
      const total = audio.duration
      if (
        !manualSeekRef.current &&
        total > 0 &&
        lastTimeRef.current > 3 &&
        lastTimeRef.current > total - 2 &&
        time < 1.5
      ) {
        lastTimeRef.current = 0
        nextRef.current()
        return
      }
      lastTimeRef.current = time
      setPositionSafe(time)
    }

    const onSeeked = () => {
      lastTimeRef.current = audio.currentTime
    }
    const onMetadata = () => {
      if (!audioActiveRef.current) return
      if (Number.isFinite(audio.duration) && audio.duration > 0) setLiveDuration(audio.duration)
    }
    const onPlay = () => {
      if (!audioActiveRef.current) return
      setAudioError(null)
      setIsBuffering(false)
      setIsPlaying(true)
      setHasStarted(true)
    }

    const onBuffering = () => {
      if (audioActiveRef.current) setIsBuffering(true)
    }

    const onCanPlay = () => {
      if (audioActiveRef.current) setIsBuffering(false)
    }
    const onPause = () => {
      if (!audioActiveRef.current) return
      setIsBuffering(false)
      setIsPlaying(false)
    }
    const onEnded = () => {
      if (audioActiveRef.current) nextRef.current()
    }
    const onError = () => {
      if (!audioActiveRef.current) return
      setAudioError('Не удалось воспроизвести этот трек')
      setIsBuffering(false)
      setIsPlaying(false)
    }

    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('seeked', onSeeked)
    audio.addEventListener('loadstart', onBuffering)
    audio.addEventListener('waiting', onBuffering)
    audio.addEventListener('canplay', onCanPlay)
    audio.addEventListener('loadedmetadata', onMetadata)
    audio.addEventListener('durationchange', onMetadata)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('ended', onEnded)
    audio.addEventListener('error', onError)
    audioRef.current = audio

    return () => {
      audioActiveRef.current = false
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('seeked', onSeeked)
      audio.removeEventListener('loadstart', onBuffering)
      audio.removeEventListener('waiting', onBuffering)
      audio.removeEventListener('canplay', onCanPlay)
      audio.removeEventListener('loadedmetadata', onMetadata)
      audio.removeEventListener('durationchange', onMetadata)
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('error', onError)
      audioRef.current = null
    }
  }, [setPositionSafe])

  // Simulated playback clock for bundled demo tracks.
  useEffect(() => {
    if (!isPlaying || isLive || isAudius || isProxy) return
    let last = performance.now()
    const id = window.setInterval(() => {
      const now = performance.now()
      const delta = (now - last) / 1000
      last = now
      setPositionSafe(Math.min(positionRef.current + delta, duration))
    }, 200)
    return () => window.clearInterval(id)
  }, [isPlaying, isLive, isAudius, isProxy, duration, setPositionSafe])

  // Demo tracks auto-advance on end; live engines report their own end event.
  useEffect(() => {
    if (isLive || isAudius || isProxy || !isPlaying || duration <= 0) return
    if (position >= duration - 0.1) next()
  }, [position, duration, isPlaying, isLive, isAudius, isProxy, next])

  // Resolve the next track while the current one plays, so skipping is fast.
  useEffect(() => {
    if (!ytdlpEnabled || !isPlaying || !current.videoId) return
    const index = queue.findIndex((track) => track.id === current.id)
    if (index === -1) return
    const nextTrack = queue[index + 1] ?? (queue.length > 1 ? queue[0] : undefined)
    if (!nextTrack?.videoId || nextTrack.id === current.id) return
    const timer = window.setTimeout(() => warmTrack(nextTrack.videoId!), 2500)
    return () => window.clearTimeout(timer)
  }, [current.id, current.videoId, isPlaying, queue])

  // Ask iOS to treat this as media playback (ignores the silent switch where supported).
  useEffect(() => {
    const session = (navigator as Navigator & { audioSession?: { type?: string } }).audioSession
    if (!session) return
    try {
      session.type = 'playback'
    } catch {
      /* older Safari */
    }
  }, [])

  // Media Session: lock-screen metadata and controls (iOS/Android).
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
    const session = navigator.mediaSession

    if (typeof MediaMetadata !== 'undefined') {
      const type = current.cover.startsWith('data:image/svg') ? 'image/svg+xml' : 'image/jpeg'
      session.metadata = new MediaMetadata({
        title: current.title,
        artist: current.artist,
        album: current.album || 'Sona',
        artwork: current.cover ? [{ src: current.cover, sizes: '512x512', type }] : [],
      })
    }

    try {
      session.setActionHandler('play', () => toggle())
      session.setActionHandler('pause', () => toggle())
      session.setActionHandler('previoustrack', () => prev())
      session.setActionHandler('nexttrack', () => next())
      session.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') seek(details.seekTime)
      })
      // Without this iOS shows ±10s instead of previous/next.
      session.setActionHandler('seekbackward', null)
      session.setActionHandler('seekforward', null)
    } catch {
      /* some actions are unsupported */
    }

    session.playbackState = isPlaying ? 'playing' : 'paused'
  }, [current, isPlaying, toggle, prev, next, seek])

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || duration <= 0) return
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: 1,
        position: Math.min(Math.max(position, 0), duration),
      })
    } catch {
      /* iOS may reject updates during a seek */
    }
  }, [position, duration])

  // Derive the ambient palette from the actual cover pixels.
  useEffect(() => {
    let cancelled = false
    setPalette(current.palette)
    void extractPalette(current.cover).then((extracted) => {
      if (!cancelled && extracted) setPalette(extracted)
    })
    return () => {
      cancelled = true
    }
  }, [current])

  const value = useMemo<PlayerApi>(
    () => ({
      current,
      queue,
      isPlaying,
      hasStarted,
      isLive,
      isAudius,
      isProxy,
      position,
      duration,
      progress,
      palette,
      audioError,
      isBuffering,
      play,
      toggle,
      next,
      prev,
      seek,
      registerYouTube,
      reportPosition,
      reportDuration,
      reportState,
      reportEnded,
    }),
    [
      current,
      queue,
      isPlaying,
      hasStarted,
      isLive,
      isAudius,
      isProxy,
      position,
      duration,
      progress,
      palette,
      audioError,
      isBuffering,
      play,
      toggle,
      next,
      prev,
      seek,
      registerYouTube,
      reportPosition,
      reportDuration,
      reportState,
      reportEnded,
    ],
  )

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>
}

export function usePlayer(): PlayerApi {
  const context = useContext(PlayerContext)
  if (!context) throw new Error('usePlayer must be used inside <PlayerProvider>')
  return context
}
