import { useState, type ReactNode } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { AmbientBackground } from './components/AmbientBackground'
import { MiniPlayer } from './components/MiniPlayer'
import { TabBar } from './components/TabBar'
import type { TabId } from './components/nav'
import { haptic } from './lib/telegram'
import { usePlayer } from './state/PlayerContext'
import { LibraryScreen } from './screens/LibraryScreen'
import { PlayerScreen } from './screens/PlayerScreen'
import { SearchScreen } from './screens/SearchScreen'

interface PanelProps {
  active: boolean
  children: ReactNode
}

/** Screens stay mounted so search text and scroll position survive tab hops. */
function Panel({ active, children }: PanelProps) {
  return (
    <motion.div
      initial={false}
      animate={{ opacity: active ? 1 : 0, y: active ? 0 : 10 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      aria-hidden={!active}
      inert={!active}
      className="absolute inset-0"
      style={{ pointerEvents: active ? 'auto' : 'none' }}
    >
      {children}
    </motion.div>
  )
}

export default function App() {
  const [tab, setTab] = useState<TabId>('search')
  const { hasStarted } = usePlayer()

  const goTo = (nextTab: TabId) => {
    if (nextTab === tab) return
    haptic.selection()
    setTab(nextTab)
  }

  // Keep the mini player visible after a pause so the user can resume it.
  const showMiniPlayer = tab !== 'player' && hasStarted

  return (
    <MotionConfig reducedMotion="user">
      <div className="fixed inset-x-0 top-0 flex h-screen select-none flex-col overflow-hidden bg-[#050506] text-white">
        <AmbientBackground />

        <div className="relative z-10 flex min-h-0 flex-1 flex-col">
          <main className="relative min-h-0 flex-1">
            <Panel active={tab === 'search'}>
              <SearchScreen onOpenPlayer={() => goTo('player')} />
            </Panel>
            <Panel active={tab === 'player'}>
              <PlayerScreen />
            </Panel>
            <Panel active={tab === 'library'}>
              <LibraryScreen onGoSearch={() => goTo('search')} />
            </Panel>
          </main>

          <div className="relative z-20 shrink-0 pb-[calc(env(safe-area-inset-bottom)+8px)]">
            <AnimatePresence initial={false}>
              {showMiniPlayer && <MiniPlayer key="mini-player" onOpen={() => goTo('player')} />}
            </AnimatePresence>
            <TabBar active={tab} onChange={goTo} />
          </div>
        </div>
      </div>
    </MotionConfig>
  )
}
