import { create } from 'zustand'
import type { AvatarId } from '../data/avatars'
import { createInitialFamily, db, getSettings } from '../db/database'
import { generateSalt, hashPin, isValidPin, verifyPin } from '../lib/pin'
import type { Child, Settings, Volumes } from '../types'

export type AppStatus = 'loading' | 'onboarding' | 'ready' | 'error'
export type AppMode = 'parent' | 'child'

export interface OnboardingInput {
  pin: string
  name: string
  avatarId: AvatarId
}

interface AppState {
  settings: Settings | null
  children: Child[]
  status: AppStatus
  mode: AppMode
  /** Desbloqueo de sesión: nunca se persiste en IndexedDB. */
  parentUnlocked: boolean
  /** Epoch ms del último guardado confirmado (para feedback en UI). */
  savedAt: number | null
  init: () => Promise<void>
  completeOnboarding: (input: OnboardingInput) => Promise<void>
  setVolume: (kind: keyof Volumes, value: number) => Promise<void>
  selectMode: (mode: AppMode) => void
  unlockParent: (pin: string) => Promise<boolean>
}

function isCompleteSetup(settings: Settings, children: Child[]): boolean {
  return Boolean(settings.pinHash && settings.pinSalt && children.length > 0)
}

let bootPromise: Promise<void> | null = null

/**
 * Estado raíz de la app: configuración, perfiles y sesión del Modo Padre.
 * El PIN y el desbloqueo viven solo en memoria/IndexedDB, nunca en localStorage.
 */
export const useAppStore = create<AppState>((set, get) => ({
  settings: null,
  children: [],
  status: 'loading',
  mode: 'child',
  parentUnlocked: false,
  savedAt: null,

  init: () => {
    const { status } = get()
    if (status === 'ready' || status === 'onboarding') return Promise.resolve()
    if (bootPromise) return bootPromise

    set({ status: 'loading' })
    bootPromise = (async () => {
      try {
        const [settings, children] = await Promise.all([
          getSettings(),
          db.children.toArray(),
        ])

        if (settings && isCompleteSetup(settings, children)) {
          set({
            settings,
            children,
            status: 'ready',
            mode: 'child',
            parentUnlocked: false,
          })
        } else {
          set({
            settings: settings ?? null,
            children,
            status: 'onboarding',
            mode: 'child',
            parentUnlocked: false,
          })
        }
      } catch {
        set({ status: 'error' })
      }
    })().finally(() => {
      bootPromise = null
    })

    return bootPromise
  },

  completeOnboarding: async ({ pin, name, avatarId }) => {
    const childName = name.trim()
    if (!isValidPin(pin) || !childName) {
      throw new Error('invalid-onboarding')
    }

    const pinSalt = generateSalt()
    const pinHash = await hashPin(pin, pinSalt)
    const child: Child = {
      id: crypto.randomUUID(),
      name: childName,
      avatarId,
      weeklyGoalStars: 0,
    }

    const settings = await createInitialFamily({ pinHash, pinSalt, child })
    const previousChildren = get().children.filter(
      (existing) => existing.id !== child.id,
    )

    set({
      settings,
      children: [...previousChildren, child],
      status: 'ready',
      mode: 'parent',
      parentUnlocked: true,
    })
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

  selectMode: (mode) => {
    if (mode === 'parent') {
      if (!get().parentUnlocked) return
      set({ mode })
      return
    }

    // Al volver al Modo Niño se bloquea el acceso de padre para la próxima vez.
    set({ mode: 'child', parentUnlocked: false })
  },

  unlockParent: async (pin) => {
    const { settings } = get()
    if (!settings?.pinHash || !settings.pinSalt) return false
    if (!isValidPin(pin)) return false

    try {
      const valid = await verifyPin(pin, settings.pinSalt, settings.pinHash)
      if (valid) {
        set({ parentUnlocked: true, mode: 'parent' })
      }
      return valid
    } catch {
      return false
    }
  },
}))
