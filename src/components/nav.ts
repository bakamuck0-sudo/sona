import type { LucideIcon } from 'lucide-react'
import { Disc3, Library, Search } from 'lucide-react'

export type TabId = 'search' | 'player' | 'library'

export interface TabDefinition {
  id: TabId
  label: string
  icon: LucideIcon
}

export const TABS: TabDefinition[] = [
  { id: 'search', label: 'Поиск', icon: Search },
  { id: 'player', label: 'Плеер', icon: Disc3 },
  { id: 'library', label: 'Медиатека', icon: Library },
]
