import { create } from 'zustand'
import { db, loadSettings } from '../db/database'
import type { Settings, Volumes } from '../types'

interface SettingsState {
  settings: Settings | null
  status: 'loading' | 'ready' | 'error'
  /** Epoch ms del último guardado confirmado (para feedback en UI). */
  savedAt: number | null
  init: () => Promise<void>
  setVolume: (kind: keyof Volumes, value: number) => Promise<void>
}

/**
 * Store de ejemplo del issue 1: los ajustes se cargan desde Dexie al
 * arrancar y cada edición se persiste de inmediato (≤ 500 ms).
 */
export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: null,
  status: 'loading',
  savedAt: null,

  init: async () => {
    if (get().status === 'ready') return
    try {
      const settings = await loadSettings()
      set({ settings, status: 'ready' })
    } catch {
      set({ status: 'error' })
    }
  },

  setVolume: async (kind, value) => {
    const current = get().settings
    if (!current) return

    const next: Settings = {
      ...current,
      volumes: {
        ...current.volumes,
        [kind]: Math.min(1, Math.max(0, value)),
      },
    }

    // Actualización optimista: la UI responde al instante.
    set({ settings: next })

    try {
      await db.settings.put(next)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },
}))
