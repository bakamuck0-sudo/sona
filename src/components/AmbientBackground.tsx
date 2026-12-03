import { useEffect } from 'react'
import { usePlayer } from '../state/PlayerContext'
import { withAlpha } from './utils'

/**
 * Three slow color fields derived from the cover palette, plus a vignette and
 * a fine grain layer. Only transform/opacity animate, colors cross-fade.
 */
export function AmbientBackground() {
  const { palette } = usePlayer()
  const transition = 'background-color 1100ms linear'

  // Expose the palette to the page chrome (html/body) so the iOS safe-area
  // strip below the dock blends with the ambient background.
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--palette-0', palette[0])
    root.style.setProperty('--palette-1', palette[1])
    root.style.setProperty('--palette-2', palette[2])
  }, [palette])

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[#050506]" />

      <div
        className="drift-a absolute -left-[18%] -top-[16%] h-[min(62vh,540px)] w-[min(62vh,540px)] rounded-full blur-[90px]"
        style={{ backgroundColor: withAlpha(palette[0], 0.34), transition }}
      />
      <div
        className="drift-b absolute -right-[22%] top-[26%] h-[min(56vh,480px)] w-[min(56vh,480px)] rounded-full blur-[100px]"
        style={{ backgroundColor: withAlpha(palette[1], 0.28), transition }}
      />
      <div
        className="drift-c absolute -bottom-[18%] left-[8%] h-[min(48vh,420px)] w-[min(48vh,420px)] rounded-full blur-[110px]"
        style={{ backgroundColor: withAlpha(palette[2], 0.26), transition }}
      />

      <div className="absolute inset-0 bg-[radial-gradient(130%_70%_at_50%_-12%,rgba(255,255,255,0.07),transparent_58%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(120%_120%_at_50%_50%,transparent_34%,rgba(5,5,6,0.72)_100%)]" />
      <div
        className="absolute inset-x-0 bottom-0 h-[42vh]"
        style={{
          background: `linear-gradient(to top, ${withAlpha(palette[0], 0.3)}, ${withAlpha(palette[1], 0.1)} 45%, transparent)`,
        }}
      />
      <div className="noise absolute inset-0" />
    </div>
  )
}
