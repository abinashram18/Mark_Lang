/**
 * The looks the learner can pick. The colours live in themes.css; here are only the ones needed
 * in code: `bar` for the phone's top bar and `swatch` for the picker button.
 */
export const THEMES = [
  { id: 'nova', bar: '#080b1c', swatch: ['#080b1c', '#6fdcff'] },
  { id: 'light', bar: '#f2f2fc', swatch: ['#f2f2fc', '#4f46e5'] },
  { id: 'dark', bar: '#0e121b', swatch: ['#0e121b', '#7ea4ff'] },
  { id: 'sunlight', bar: '#ffe9a8', swatch: ['#ffe9a8', '#a63c00'] },
  { id: 'ocean', bar: '#041c2c', swatch: ['#041c2c', '#35e0e8'] },
  { id: 'lightning', bar: '#120f2e', swatch: ['#120f2e', '#ffe14d'] },
  { id: 'armour', bar: '#3a0a0c', swatch: ['#3a0a0c', '#ffc933'] },
  { id: 'cricket', bar: '#0d0d0f', swatch: ['#d8121f', '#0d0d0f'] },
] as const

export function applyTheme(id: string): void {
  const theme = THEMES.find((t) => t.id === id) ?? THEMES[0]
  document.documentElement.dataset.theme = theme.id
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.bar)
}
