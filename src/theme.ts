import { create } from 'zustand'

export const themes = {
  Obsidian: ['#09090b', '#111113', '#18181b', '#27272a', '#ffffff', '#a1a1aa', '#65e6ac'],
  Graphite: ['#17171b', '#202025', '#29292f', '#3a3a43', '#fafafa', '#b8b8c0', '#c4b5fd'],
  'GitHub Dark': ['#0d1117', '#161b22', '#21262d', '#30363d', '#f0f6fc', '#9daab9', '#56d364'],
  'Midnight Blue': ['#070c19', '#0d1528', '#132039', '#233452', '#f0f5ff', '#a5b4ce', '#74baff'],
  Forest: ['#06150e', '#0c2118', '#10291d', '#1d362b', '#e9fcf2', '#a3c4b2', '#8cea9c'],
  Monochrome: ['#000000', '#101010', '#181818', '#303030', '#ffffff', '#a4a4a4', '#eeeeee'],
  Arctic: ['#f3f6fa', '#ffffff', '#e7edf4', '#d2dbe5', '#101521', '#515e75', '#037660'],
} as const
export type Theme = keyof typeof themes
export const names = Object.keys(themes) as Theme[]
export const useUI = create<{
  theme: Theme; slide: number; forks: boolean; show: 'About' | 'Export' | null; fullscreen: boolean
}>(() => ({ theme: 'Obsidian', slide: 0, forks: false, show: null, fullscreen: false }))
export const update = useUI.setState
export function applyTheme(theme: Theme) {
  const root = document.documentElement
  const vars = ['bg', 'surface', 'card', 'line', 'text', 'muted', 'accent']
  themes[theme].forEach((value, i) => root.style.setProperty('--' + vars[i], value))
  root.style.colorScheme = theme === 'Arctic' ? 'light' : 'dark'
}
