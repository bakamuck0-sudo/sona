import { cn } from '../lib/format'

interface EqualizerProps {
  playing: boolean
  color: string
  className?: string
}

const BARS = [62, 100, 46, 82]

/** Four bars that breathe while the track is playing, freeze when paused. */
export function Equalizer({ playing, color, className }: EqualizerProps) {
  return (
    <span
      aria-hidden="true"
      className={cn('flex h-4 items-end gap-[3px]', className)}
    >
      {BARS.map((height, index) => (
        <span
          key={index}
          className="eq-bar w-[3px] rounded-full"
          style={{
            height: `${height}%`,
            backgroundColor: color,
            animationDelay: `${index * 0.16}s`,
            animationPlayState: playing ? 'running' : 'paused',
          }}
        />
      ))}
    </span>
  )
}
