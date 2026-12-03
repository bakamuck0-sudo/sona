import { useEffect, useRef, useState } from 'react'
import { cn } from '../lib/format'

interface MarqueeTextProps {
  text: string
  className?: string
}

/**
 * Scrolls the title only when it actually overflows, so short titles stay
 * perfectly still and long ones never get cut without a hint.
 */
export function MarqueeText({ text, className }: MarqueeTextProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLSpanElement>(null)
  const [overflowing, setOverflowing] = useState(false)

  useEffect(() => {
    const wrap = wrapRef.current
    const label = textRef.current
    if (!wrap || !label) return

    const measure = () => {
      setOverflowing(label.scrollWidth > wrap.clientWidth + 1)
    }
    measure()

    const observer = new ResizeObserver(measure)
    observer.observe(wrap)
    return () => observer.disconnect()
  }, [text])

  return (
    <div ref={wrapRef} className="overflow-hidden">
      <div className={cn('flex w-max', overflowing && 'marquee-track')}>
        <span ref={textRef} className={cn('whitespace-nowrap', className)}>
          {text}
        </span>
        {overflowing && (
          <span aria-hidden="true" className={cn('whitespace-nowrap pl-10', className)}>
            {text}
          </span>
        )}
      </div>
    </div>
  )
}
