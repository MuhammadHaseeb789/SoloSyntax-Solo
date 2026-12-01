/**
 * Demo-only network state simulator (active when VITE_API_MODE=mock).
 * Lets reviewers force loading / empty / error / offline states without a backend.
 */
export type SimMode = 'normal' | 'slow' | 'empty' | 'error' | 'offline'
const KEY = 'obehub.sim'
let mode: SimMode = read()
const listeners = new Set<(m: SimMode) => void>()

function read(): SimMode {
  try {
    const fromUrl = new URLSearchParams(globalThis.location?.search ?? '').get('simulate') as SimMode | null
    if (fromUrl && ['normal', 'slow', 'empty', 'error', 'offline'].includes(fromUrl)) return fromUrl
    return (sessionStorage.getItem(KEY) as SimMode) || 'normal'
  } catch {
    return 'normal'
  }
}

export const simulator = {
  get: () => mode,
  set(m: SimMode) {
    mode = m
    try { sessionStorage.setItem(KEY, m) } catch { /* ignore */ }
    listeners.forEach((l) => l(m))
  },
  subscribe(fn: (m: SimMode) => void) {
    listeners.add(fn)
    return () => { listeners.delete(fn) }
  },
}
