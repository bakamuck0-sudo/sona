import { useState } from 'react'
import { motion } from 'framer-motion'
import { Heart } from 'lucide-react'
import { cn } from '../lib/format'
import { haptic } from '../lib/telegram'
import { accentOf } from './utils'
import type { Palette } from '../lib/palette'

interface LikeButtonProps {
  liked: boolean
  onToggle: () => void
  palette: Palette
  label?: string
  className?: string
}

/** Heart with a spring pop, a soft ring burst and a palette-tinted fill. */
export function LikeButton({ liked, onToggle, palette, label, className }: LikeButtonProps) {
  const accent = accentOf(palette)
  const [burst, setBurst] = useState(0)

  return (
    <motion.button
      type="button"
      aria-label={label ?? (liked ? 'Убрать из медиатеки' : 'Добавить в медиатеку')}
      aria-pressed={liked}
      whileTap={{ scale: 0.88 }}
      onClick={() => {
        if (liked) {
          haptic.tap()
        } else {
          haptic.success()
        }
        setBurst((value) => value + 1)
        onToggle()
      }}
      className={cn(
        'press relative inline-flex h-11 w-11 items-center justify-center rounded-full',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40',
        className,
      )}
    >
      {burst > 0 && (
        <motion.span
          key={burst}
          aria-hidden="true"
          initial={{ scale: 0.7, opacity: 0.55 }}
          animate={{ scale: 1.9, opacity: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className="pointer-events-none absolute inset-0 rounded-full border"
          style={{ borderColor: accent }}
        />
      )}
      <motion.span
        key={liked ? 'on' : 'off'}
        initial={{ scale: liked ? 0.72 : 1 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 520, damping: 17 }}
        className="flex items-center justify-center"
      >
        <Heart
          className="h-[22px] w-[22px] transition-colors duration-300"
          strokeWidth={liked ? 0 : 1.7}
          style={{ color: liked ? accent : 'rgba(255,255,255,0.62)' }}
          fill={liked ? accent : 'none'}
        />
      </motion.span>
    </motion.button>
  )
}
