/**
 * Built-in light and dark theme token palettes (1:1 parity with praisonai_visual/kit.py).
 * Each preset defines 13 semantic tokens so brand swaps never touch layout geometry.
 */

export const THEMES = {
  light: {
    ink: '#20211e',
    body: '#3c3d38',
    muted: '#74756e',
    line: '#b8b7ab',
    card: '#fffef8',
    soft: '#f3f0e6',
    acc: '#9a6a12',
    accbg: '#f6ead0',
    ok: '#2f6b45',
    okbg: '#e1eedf',
    back: '#9b3b2e',
    hi: '#efe6cf',
    bg: '#ffffff',
  },
  dark: {
    ink: '#e6edf3',
    body: '#c9d1d9',
    muted: '#9198a1',
    line: '#3d444d',
    card: '#161b22',
    soft: '#1c2128',
    acc: '#e0b25a',
    accbg: '#3a2f1a',
    ok: '#8fc39b',
    okbg: '#1f3326',
    back: '#e38d7f',
    hi: '#2d2716',
    bg: '#0d1117',
  },
}

/** Optional accent presets for the interactive playground and embedding hosts. */
export const ACCENT_PRESETS = {
  amber: {
    light: { acc: '#9a6a12', accbg: '#f6ead0', hi: '#efe6cf' },
    dark: { acc: '#e0b25a', accbg: '#3a2f1a', hi: '#2d2716' },
  },
  indigo: {
    light: { acc: '#4f46e5', accbg: '#eef2ff', hi: '#e0e7ff' },
    dark: { acc: '#818cf8', accbg: '#1e1b4b', hi: '#25244d' },
  },
  teal: {
    light: { acc: '#0f766e', accbg: '#ccfbf1', hi: '#e6f7f5' },
    dark: { acc: '#2dd4bf', accbg: '#134e4a', hi: '#153230' },
  },
  rose: {
    light: { acc: '#be123c', accbg: '#ffe4e6', hi: '#fde8ec' },
    dark: { acc: '#fb7185', accbg: '#4c0519', hi: '#3a1420' },
  },
}

export function resolveTheme(mode = 'light', overrides = undefined) {
  const base = THEMES[mode === 'dark' ? 'dark' : 'light']
  return overrides ? { ...base, ...overrides } : { ...base }
}
