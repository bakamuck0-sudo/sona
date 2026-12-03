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
import { clamp } from '../lib/format'
import { extractPalette, type Palette } from '../lib/palette'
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
  /** Elapsed seconds. */
  position: number
  /** Track length in seconds. */
  duration: number
  /** 0..1 */
  progress: number
  /** Accent colors derived from the current cover. */
  palette: Palette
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
  const [palette, setPalette] = useState<Palette>(tracks[0]?.palette ?? FALLBACK_PALETTE)

  const positionRef = useRef(0)
  const controlsRef = useRef<YouTubeControls | null>(null)
  const nextRef = useRef<() => void>(() => {})

  const isLive = Boolean(current.videoId)
  const duration = isLive ? (liveDuration > 0 ? liveDuration : current.duration) : current.duration
  const progress = duration > 0 ? clamp(position / duration, 0, 1) : 0

  const setPositionSafe = useCallback((value: number) => {
    positionRef.current = value
    setPosition(value)
  }, [])

  const play = useCallback(
    (track: Track, list?: Track[]) => {
      setQueue(list && list.length > 0 ? list : tracks)
      setCurrent(track)
      setPositionSafe(0)
      setLiveDuration(0)
      setIsPlaying(true)
      setHasStarted(true)
    },
    [setPositionSafe],
  )

  const toggle = useCallback(() => {
    setHasStarted(true)
    if (isLive) {
      // Call the player synchronously inside the tap so mobile WebViews treat
      // it as a user gesture instead of blocking autoplay.
      if (isPlaying) controlsRef.current?.pause()
      else controlsRef.current?.play()
    }
    setIsPlaying((value) => !value)
  }, [isLive, isPlaying])

  const advance = useCallback(
    (direction: 1 | -1) => {
      const list = queue.length > 0 ? queue : tracks
      const index = list.findIndex((track) => track.id === current.id)
      const nextIndex = index === -1 ? 0 : (index + direction + list.length) % list.length
      const nextTrack = list[nextIndex]
      if (!nextTrack) return
      setCurrent(nextTrack)
      setPositionSafe(0)
      setLiveDuration(0)
      setIsPlaying(true)
      setHasStarted(true)
    },
    [queue, current.id, setPositionSafe],
  )

  const next = useCallback(() => advance(1), [advance])

  const prev = useCallback(() => {
    // Apple Music behavior: restart the track first, then go back.
    if (positionRef.current > 3) {
      setPositionSafe(0)
      if (isLive) controlsRef.current?.seek(0)
      return
    }
    advance(-1)
  }, [advance, isLive, setPositionSafe])

  const seek = useCallback(
    (seconds: number) => {
      const target = clamp(seconds, 0, duration)
      setPositionSafe(target)
      if (isLive) controlsRef.current?.seek(target)
    },
    [duration, isLive, setPositionSafe],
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

  // Simulated playback clock for bundled demo tracks.
  useEffect(() => {
    if (!isPlaying || isLive) return
    let last = performance.now()
    const id = window.setInterval(() => {
      const now = performance.now()
      const delta = (now - last) / 1000
      last = now
      setPositionSafe(Math.min(positionRef.current + delta, duration))
    }, 200)
    return () => window.clearInterval(id)
  }, [isPlaying, isLive, duration, setPositionSafe])

  // Demo tracks auto-advance on end; live tracks are advanced by the player event.
  useEffect(() => {
    if (isLive || !isPlaying || duration <= 0) return
    if (position >= duration - 0.1) next()
  }, [position, duration, isPlaying, isLive, next])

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
      position,
      duration,
      progress,
      palette,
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
      position,
      duration,
      progress,
      palette,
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
