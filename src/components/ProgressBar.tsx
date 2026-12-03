import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { clamp, formatTime } from '../lib/format'
import { haptic } from '../lib/telegram'
import type { Palette } from '../lib/palette'
import { accentOf } from './utils'

interface ProgressBarProps {
  position: number
  duration: number
  progress: number
  palette: Palette
  onSeek: (seconds: number) => void
}

/**
 * Seek bar with a 44px touch lane, drag-to-scrub, a thumb that only appears
 * on interaction, and full keyboard support.
 */
export function ProgressBar({ position, duration, progress, palette, onSeek }: ProgressBarProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const [draft, setDraft] = useState(0)
  const [hovered, setHovered] = useState(false)

  const accent = accentOf(palette)
  const value = dragging ? draft : progress
  const shown = dragging ? draft * duration : position

  const ratioAt = (clientX: number): number => {
    const element = trackRef.current
    if (!element) return 0
    const rect = element.getBoundingClientRect()
    if (rect.width === 0) return 0
    return clamp((clientX - rect.left) / rect.width, 0, 1)
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    setDraft(ratioAt(event.clientX))
    setDragging(true)
    haptic.tap()
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return
    setDraft(ratioAt(event.clientX))
  }

  const finish = (clientX: number) => {
    if (!dragging) return
    const ratio = ratioAt(clientX)
    setDragging(false)
    onSeek(ratio * duration)
    haptic.tap()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 15 : 5
    let target: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') target = position + step
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') target = position - step
    if (event.key === 'Home') target = 0
    if (event.key === 'End') target = duration
    if (target === null) return
    event.preventDefault()
    onSeek(clamp(target, 0, duration))
  }

  return (
    <div className="select-none">
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Позиция трека"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(shown)}
        aria-valuetext={`${formatTime(shown)} из ${formatTime(duration)}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => finish(event.clientX)}
        onPointerCancel={() => setDragging(false)}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onKeyDown={handleKeyDown}
        className="group relative flex h-11 w-full cursor-pointer items-center focus-visible:outline-none"
        style={{ touchAction: 'none' }}
      >
        <div className="relative h-[5px] w-full rounded-full bg-white/[0.13]">
          <div
            className="absolute inset-y-0 left-0 rounded-full"
            style={{
              width: `${value * 100}%`,
              backgroundImage: `linear-gradient(90deg, ${accent}, ${palette[1]})`,
              boxShadow: `0 0 16px ${accent}55`,
              transition: dragging ? 'none' : 'width 200ms linear',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 h-[13px] w-[13px] rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,0.65)]"
            style={{
              left: `${value * 100}%`,
              opacity: dragging || hovered ? 1 : 0,
              transform: `translate(-50%, -50%) scale(${dragging ? 1.18 : 1})`,
              transition: 'opacity 160ms linear, transform 160ms var(--ease-soft)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full opacity-0 ring-2 ring-white/25 transition-opacity duration-150 group-focus-visible:opacity-100"
          />
        </div>
      </div>
      <div className="mt-0 flex items-center justify-between text-[11px] tabular-nums text-white/40">
        <span>{formatTime(shown)}</span>
        <span>{formatTime(duration)}</span>
      </div>
    </div>
  )
}
