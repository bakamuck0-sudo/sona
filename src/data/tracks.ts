import type { MusicSource, Track } from '../types'

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Generates a square, offline-friendly abstract cover as an SVG data URI.
 * Deterministic per seed so covers stay stable between reloads.
 */
function makeCover(a: string, b: string, c: string, seed: number): string {
  const rand = mulberry32(seed)
  const angle = Math.round(rand() * 90) + 20
  const rad = (angle * Math.PI) / 180
  const x2 = (0.5 + Math.cos(rad) / 2).toFixed(3)
  const y2 = (0.5 + Math.sin(rad) / 2).toFixed(3)

  const blobs = Array.from({ length: 4 }, () => {
    const cx = Math.round(90 + rand() * 460)
    const cy = Math.round(90 + rand() * 460)
    const r = Math.round(110 + rand() * 190)
    const fill = rand() > 0.45 ? c : '#ffffff'
    const opacity = (0.18 + rand() * 0.5).toFixed(2)
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" opacity="${opacity}"/>`
  }).join('')

  const ring1 = Math.round(150 + rand() * 40)
  const ring2 = ring1 + Math.round(55 + rand() * 35)
  const ringX = Math.round(240 + rand() * 160)
  const ringY = Math.round(240 + rand() * 160)

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" width="640" height="640">
<defs>
  <linearGradient id="g" x1="0" y1="0" x2="${x2}" y2="${y2}">
    <stop offset="0" stop-color="${a}"/>
    <stop offset="1" stop-color="${b}"/>
  </linearGradient>
  <radialGradient id="v" cx="50%" cy="45%" r="72%">
    <stop offset="0.55" stop-color="#000" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity="0.55"/>
  </radialGradient>
  <filter id="blur" x="-50%" y="-50%" width="200%" height="200%">
    <feGaussianBlur stdDeviation="72"/>
  </filter>
  <filter id="grain">
    <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="linear" slope="0.55"/></feComponentTransfer>
  </filter>
</defs>
<rect width="640" height="640" fill="url(#g)"/>
<g filter="url(#blur)">${blobs}</g>
<g fill="none" stroke="#ffffff" stroke-opacity="0.16">
  <circle cx="${ringX}" cy="${ringY}" r="${ring1}" stroke-width="1.5"/>
  <circle cx="${ringX}" cy="${ringY}" r="${ring2}" stroke-width="1"/>
</g>
<rect width="640" height="640" fill="url(#v)"/>
<rect width="640" height="640" filter="url(#grain)" opacity="0.22" style="mix-blend-mode:overlay"/>
</svg>`

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace(/\n/g, ''))}`
}

type Seed = {
  id: string
  title: string
  artist: string
  album: string
  source: MusicSource
  duration: number
  year: number
  palette: [string, string, string]
}

const seeds: Seed[] = [
  {
    id: 'midnight-city',
    title: 'Midnight City',
    artist: 'M83',
    album: "Hurry Up, We're Dreaming",
    source: 'youtube',
    duration: 243,
    year: 2011,
    palette: ['#5b2a86', '#ff7a3d', '#2b1055'],
  },
  {
    id: 'blinding-lights',
    title: 'Blinding Lights',
    artist: 'The Weeknd',
    album: 'After Hours',
    source: 'youtube',
    duration: 200,
    year: 2019,
    palette: ['#d92b3a', '#1b2a6b', '#ff5f6d'],
  },
  {
    id: 'nightcall',
    title: 'Nightcall',
    artist: 'Kavinsky',
    album: 'OutRun',
    source: 'soundcloud',
    duration: 258,
    year: 2010,
    palette: ['#ff2e63', '#2b3a67', '#ffb86b'],
  },
  {
    id: 'weightless',
    title: 'Weightless',
    artist: 'Marconi Union',
    album: 'Ambient Transmissions',
    source: 'soundcloud',
    duration: 480,
    year: 2012,
    palette: ['#0f5257', '#1b6ca8', '#8fd3c7'],
  },
  {
    id: 'sunset-lover',
    title: 'Sunset Lover',
    artist: 'Petit Biscuit',
    album: 'Presence',
    source: 'soundcloud',
    duration: 238,
    year: 2015,
    palette: ['#ff7e5f', '#feb47b', '#6a3093'],
  },
  {
    id: 'instant-crush',
    title: 'Instant Crush',
    artist: 'Daft Punk',
    album: 'Random Access Memories',
    source: 'youtube',
    duration: 337,
    year: 2013,
    palette: ['#243b8f', '#7b2ff7', '#00c2ff'],
  },
  {
    id: 'intro',
    title: 'Intro',
    artist: 'The xx',
    album: 'xx',
    source: 'youtube',
    duration: 128,
    year: 2009,
    palette: ['#2f2f35', '#5a5a66', '#c9c9d4'],
  },
  {
    id: 'a-moment-apart',
    title: 'A Moment Apart',
    artist: 'ODESZA',
    album: 'A Moment Apart',
    source: 'soundcloud',
    duration: 234,
    year: 2017,
    palette: ['#c9973f', '#0d5c63', '#f2d6a2'],
  },
  {
    id: 'gruppa-krovi',
    title: 'Группа крови',
    artist: 'Кино',
    album: 'Группа крови',
    source: 'youtube',
    duration: 285,
    year: 1988,
    palette: ['#8c1c13', '#2b2b2b', '#e6b8a2'],
  },
  {
    id: 'rozovoe-vino',
    title: 'Розовое вино',
    artist: 'Элджей & Feduk',
    album: 'Розовое вино',
    source: 'youtube',
    duration: 200,
    year: 2017,
    palette: ['#ff4d8d', '#7a1fa2', '#ffd1e3'],
  },
  {
    id: 'plachu-na-tehno',
    title: 'Плачу на техно',
    artist: 'Cream Soda & Хлеб',
    album: 'Наизнанку',
    source: 'soundcloud',
    duration: 173,
    year: 2020,
    palette: ['#00c2c7', '#e63946', '#12263a'],
  },
  {
    id: 'sol',
    title: 'Sol',
    artist: 'Blanco White',
    album: 'On the Other Side',
    source: 'soundcloud',
    duration: 250,
    year: 2016,
    palette: ['#d8a24a', '#3d5a40', '#f3e3c3'],
  },
]

export const tracks: Track[] = seeds.map((seed, index) => ({
  ...seed,
  cover: makeCover(seed.palette[0], seed.palette[1], seed.palette[2], 1000 + index * 137),
  demo: true,
}))

export const trackById = new Map(tracks.map((track) => [track.id, track]))

/** Case-insensitive search across title, artist and album, scoped to a source. */
export function searchTracks(query: string, source: MusicSource): Track[] {
  const q = query.trim().toLowerCase()
  const pool = tracks.filter((track) => track.source === source)
  if (!q) return pool
  return pool.filter((track) =>
    `${track.title} ${track.artist} ${track.album}`.toLowerCase().includes(q),
  )
}

export function findTrack(id: string): Track | undefined {
  return trackById.get(id)
}
