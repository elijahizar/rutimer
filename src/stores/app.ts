import { create } from 'zustand'
import type { AvatarId } from '../data/avatars'
import { getTaskIconId, getTaskSuggestedMinutes } from '../data/tasks'
import { getTemplate } from '../data/templates'
import { es } from '../i18n/es'
import { createInitialFamily, db, getSettings } from '../db/database'
import type { MarkStatus } from '../lib/completion'
import { dateKey, purgeCutoffKey } from '../lib/engine'
import { normalizeRoutine } from '../lib/routines'
import { generateSalt, hashPin, isValidPin, verifyPin } from '../lib/pin'
import { pauseSession, resumeSession } from '../lib/session'
import type {
  Child,
  DayLog,
  DayLogEntry,
  Routine,
  Settings,
  Volumes,
} from '../types'

export type AppStatus = 'loading' | 'onboarding' | 'ready' | 'error'
export type AppMode = 'parent' | 'child'

/** Techo de la meta semanal por niño (0 = desactivada, PRD US-4). */
export const MAX_GOAL_STARS = 50

export interface OnboardingInput {
  pin: string
  name: string
  avatarId: AvatarId
}

/** Datos de un niño nuevo para el Modo Padre (el store genera el `id`). */
export interface NewChildInput {
  name: string
  avatarId: AvatarId
}

/** Datos de una tarea nueva; el store genera `id` y fija `useTTS`. */
export interface NewRoutineTask {
  name: string
  iconId: string
  startMinutes: number
  durationMinutes: number
}

interface AppState {
  settings: Settings | null
  children: Child[]
  routines: Routine[]
  /** Registro del día del niño con rutina activa (null en idle/carga). */
  dayLog: DayLog | null
  /** Historial de `DayLog` por niño (resumen semanal, meta y racha). */
  logsByChild: Record<string, DayLog[]>
  /**
   * Cuándo observó esta sesión la rutina activa por primera vez (memoria,
   * no se persiste): separa `missed` con ventana viva de `untracked`.
   */
  activeRoutineSeenAt: number | null
  status: AppStatus
  mode: AppMode
  /** Desbloqueo de sesión: nunca se persiste en IndexedDB. */
  parentUnlocked: boolean
  /** Epoch ms del último guardado confirmado (para feedback en UI). */
  savedAt: number | null
  init: () => Promise<void>
  completeOnboarding: (input: OnboardingInput) => Promise<void>
  /** Crea un perfil de niño más (selector de perfiles del Modo Niño). */
  addChild: (input: NewChildInput) => Promise<void>
  /** Recuerda el último niño activo (`Settings.lastChildId`, US-7). */
  selectChild: (childId: string) => Promise<void>
  setVolume: (kind: keyof Volumes, value: number) => Promise<void>
  setVoiceId: (voiceId: string) => Promise<void>
  setWarnings: (warningsMin: number[]) => Promise<void>
  applyTemplate: (templateId: string, childId: string) => Promise<void>
  setRoutineDays: (routineId: string, days: number[]) => Promise<void>
  /**
   * Alterna «Desactivar hoy» (enfermedad/feriado, PRD US-3): la rutina no
   * auto-arranca y el día queda sin log (neutral para la racha).
   */
  toggleRoutineToday: (routineId: string) => Promise<void>
  setTaskStart: (routineId: string, taskId: string, minutes: number) => Promise<void>
  addRoutineTask: (routineId: string, task: NewRoutineTask) => Promise<void>
  removeRoutineTask: (routineId: string, taskId: string) => Promise<void>
  renameRoutineTask: (routineId: string, taskId: string, name: string) => Promise<void>
  reorderRoutineTasks: (routineId: string, orderedTaskIds: string[]) => Promise<void>
  deleteRoutine: (routineId: string) => Promise<void>
  /**
   * Crea (si no existe) el `DayLog` del día al resolverse una rutina activa
   * y lo expone en estado. Idempotente: la recarga a mitad de rutina no
   * duplica ni reescribe. `seenAt` anota cuándo esta sesión la observó.
   */
  ensureDayLog: (
    childId: string,
    date: string,
    routineId: string,
    startedAt: number,
    seenAt: number,
  ) => Promise<void>
  /** Marca «¡Hecho!» de una tarea: append optimista + put inmediato. */
  markTask: (
    taskId: string,
    status: MarkStatus,
    markedAt: number,
  ) => Promise<void>
  /** Registra `skipped` (gate rápido del padre): sin estrella ni racha. */
  skipTask: (taskId: string, at: number) => Promise<void>
  /** Congela el reloj de la rutina del día (persistido en `DayLog.session`). */
  pauseRoutine: () => Promise<void>
  /** Reanuda la rutina: el reloj continúa donde se pausó (ADR-0006). */
  resumeRoutine: () => Promise<void>
  /** Añade entradas `missed` inferidas (idempotente por tarea). */
  applyMissedEntries: (entries: DayLogEntry[]) => Promise<void>
  /** Carga todos los `DayLog` de un niño (agregación de semana/racha). */
  loadChildLogs: (childId: string) => Promise<void>
  /** Meta de estrellas del niño (0 = desactivada, PRD US-4). */
  setChildGoalStars: (childId: string, stars: number) => Promise<void>
  /** Texto del premio (≤ 60 caracteres, PRD US-4). */
  setChildRewardText: (childId: string, text: string) => Promise<void>
  /** Marca la semana como celebrada (una fiesta de meta por semana). */
  markGoalCelebrated: (childId: string, week: string) => Promise<void>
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
  routines: [],
  dayLog: null,
  logsByChild: {},
  activeRoutineSeenAt: null,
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
        const [settings, children, storedRoutines] = await Promise.all([
          getSettings(),
          db.children.toArray(),
          db.routines.toArray(),
        ])

        // Purga de logs de más de 180 días (PRD §5): una vez por arranque,
        // silenciosa — nunca bloquea la carga de la app.
        try {
          await db.dayLogs.where('date').below(purgeCutoffKey(Date.now())).delete()
        } catch {
          // IndexedDB ilegible/ocupada: la purga se reintenta en el
          // siguiente arranque, no merece romper el boot.
        }

        // Reparación de rutinas pre-#4 sin snapshot de duración (NaN en el
        // picker): se normaliza y se persiste UNA sola vez.
        const routines = storedRoutines.map(normalizeRoutine)
        if (routines.some((routine, index) => routine !== storedRoutines[index])) {
          await db.routines.bulkPut(routines)
        }

        if (settings && isCompleteSetup(settings, children)) {
          set({
            settings,
            children,
            routines,
            status: 'ready',
            mode: 'child',
            parentUnlocked: false,
          })
        } else {
          set({
            settings: settings ?? null,
            children,
            routines,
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

  addChild: async ({ name, avatarId }) => {
    const childName = name.trim()
    if (!childName) return

    const child: Child = {
      id: crypto.randomUUID(),
      name: childName,
      avatarId,
      weeklyGoalStars: 0,
    }
    set({ children: [...get().children, child] })

    try {
      await db.children.put(child)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  selectChild: async (childId) => {
    const current = get().settings
    if (!current || current.lastChildId === childId) return

    const next: Settings = { ...current, lastChildId: childId }
    set({ settings: next })

    try {
      await db.settings.put(next)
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

  setVoiceId: async (voiceId) => {
    const current = get().settings
    if (!current) return

    const next: Settings = { ...current, ttsVoiceId: voiceId }
    set({ settings: next })

    try {
      await db.settings.put(next)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  setWarnings: async (warningsMin) => {
    const current = get().settings
    if (!current) return

    // Enteros 0–60 (0 = aviso apagado), orden establecido por la UI.
    const next: Settings = {
      ...current,
      warningsMin: warningsMin.map((minutes) =>
        Math.max(0, Math.min(60, Math.round(minutes))),
      ),
    }
    set({ settings: next })

    try {
      await db.settings.put(next)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  /**
   * Aplica una plantilla como rutina del niño. Nombre e icono se copian
   * desde la biblioteca en el momento de aplicar (snapshot); sin duplicar
   * la misma plantilla para el mismo niño.
   */
  applyTemplate: async (templateId, childId) => {
    const { routines } = get()
    if (routines.some((r) => r.childId === childId && r.templateId === templateId)) {
      return
    }

    const template = getTemplate(templateId)
    if (!template) return

    const routine: Routine = {
      id: crypto.randomUUID(),
      childId,
      name: es.templateNames[template.id],
      iconId: template.iconId,
      templateId: template.id,
      days: [...template.days],
      disabledDates: [],
      tasks: template.taskRefs.map((ref) => ({
        id: crypto.randomUUID(),
        name: es.taskNames[ref.taskId],
        iconId: getTaskIconId(ref.taskId),
        startMinutes: ref.startMinutes,
        durationMinutes: getTaskSuggestedMinutes(ref.taskId),
        useTTS: true,
      })),
    }

    set({ routines: [...routines, routine] })

    try {
      await db.routines.put(routine)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  setRoutineDays: async (routineId, days) => {
    const current = get().routines
    const routine = current.find((r) => r.id === routineId)
    if (!routine) return

    const next: Routine = { ...routine, days: [...days] }
    set({ routines: current.map((r) => (r.id === routineId ? next : r)) })

    try {
      await db.routines.put(next)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  toggleRoutineToday: async (routineId) => {
    const current = get().routines
    const routine = current.find((r) => r.id === routineId)
    if (!routine) return

    const today = dateKey(Date.now(), 0)
    const next: Routine = {
      ...routine,
      disabledDates: routine.disabledDates.includes(today)
        ? routine.disabledDates.filter((date) => date !== today)
        : [...routine.disabledDates, today],
    }
    set({ routines: current.map((r) => (r.id === routineId ? next : r)) })

    try {
      await db.routines.put(next)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  setTaskStart: async (routineId, taskId, minutes) => {
    const current = get().routines
    const routine = current.find((r) => r.id === routineId)
    if (!routine) return

    const safeMinutes = Math.max(0, Math.min(1439, Math.round(minutes)))
    const next: Routine = {
      ...routine,
      tasks: routine.tasks.map((task) =>
        task.id === taskId ? { ...task, startMinutes: safeMinutes } : task,
      ),
    }
    set({ routines: current.map((r) => (r.id === routineId ? next : r)) })

    try {
      await db.routines.put(next)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  addRoutineTask: async (routineId, input) => {
    const current = get().routines
    const routine = current.find((r) => r.id === routineId)
    if (!routine) return

    const name = input.name.trim()
    if (!name) return

    const next: Routine = {
      ...routine,
      tasks: [
        ...routine.tasks,
        {
          id: crypto.randomUUID(),
          name,
          iconId: input.iconId,
          startMinutes: Math.max(0, Math.min(1439, Math.round(input.startMinutes))),
          durationMinutes: Math.max(1, Math.round(input.durationMinutes)),
          useTTS: true,
        },
      ],
    }
    set({ routines: current.map((r) => (r.id === routineId ? next : r)) })

    try {
      await db.routines.put(next)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  removeRoutineTask: async (routineId, taskId) => {
    const current = get().routines
    const routine = current.find((r) => r.id === routineId)
    if (!routine) return

    const next: Routine = {
      ...routine,
      tasks: routine.tasks.filter((task) => task.id !== taskId),
    }
    set({ routines: current.map((r) => (r.id === routineId ? next : r)) })

    try {
      await db.routines.put(next)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  renameRoutineTask: async (routineId, taskId, name) => {
    const current = get().routines
    const routine = current.find((r) => r.id === routineId)
    if (!routine) return

    const trimmed = name.trim()
    if (!trimmed) return

    const next: Routine = {
      ...routine,
      tasks: routine.tasks.map((task) =>
        task.id === taskId ? { ...task, name: trimmed } : task,
      ),
    }
    set({ routines: current.map((r) => (r.id === routineId ? next : r)) })

    try {
      await db.routines.put(next)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  reorderRoutineTasks: async (routineId, orderedTaskIds) => {
    const current = get().routines
    const routine = current.find((r) => r.id === routineId)
    if (!routine) return

    const byId = new Map(routine.tasks.map((task) => [task.id, task]))
    const reordered = orderedTaskIds
      .map((id) => byId.get(id))
      .filter((task): task is Routine['tasks'][number] => task !== undefined)
    // Solo acepta permutaciones completas: ni duplicados ni ids desconocidos.
    if (reordered.length !== routine.tasks.length) return

    const next: Routine = { ...routine, tasks: reordered }
    set({ routines: current.map((r) => (r.id === routineId ? next : r)) })

    try {
      await db.routines.put(next)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  deleteRoutine: async (routineId) => {
    const current = get().routines
    if (!current.some((r) => r.id === routineId)) return

    set({ routines: current.filter((r) => r.id !== routineId) })

    try {
      await db.routines.delete(routineId)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  ensureDayLog: async (childId, date, routineId, startedAt, seenAt) => {
    const id = `${childId}:${date}`
    try {
      let log = await db.dayLogs.get(id)
      if (!log) {
        log = {
          id,
          childId,
          date,
          routineId,
          entries: [],
          session: { startedAt },
        }
        await db.dayLogs.put(log)
        set({ savedAt: Date.now() })
      }
      set({ dayLog: log, activeRoutineSeenAt: seenAt })
    } catch {
      set({ status: 'error' })
    }
  },

  markTask: async (taskId, status, markedAt) => {
    const log = get().dayLog
    if (!log || log.entries.some((entry) => entry.taskId === taskId)) return

    const entry: DayLogEntry = {
      taskId,
      status,
      markedAt,
      untracked: false,
      starsAwarded: status === 'on_time' ? 1 : 0,
    }
    const next: DayLog = { ...log, entries: [...log.entries, entry] }
    set({ dayLog: next })

    try {
      await db.dayLogs.put(next)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  skipTask: async (taskId, at) => {
    const log = get().dayLog
    if (!log || log.entries.some((entry) => entry.taskId === taskId)) return

    // «Saltar» (gate rápido): la tarea no cuenta como fallo ni da estrella.
    const entry: DayLogEntry = {
      taskId,
      status: 'skipped',
      markedAt: at,
      untracked: false,
      starsAwarded: 0,
    }
    const next: DayLog = { ...log, entries: [...log.entries, entry] }
    set({ dayLog: next })

    try {
      await db.dayLogs.put(next)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  pauseRoutine: async () => {
    const log = get().dayLog
    if (!log || log.session.pausedAt !== undefined) return

    const next: DayLog = {
      ...log,
      session: pauseSession(log.session, Date.now()),
    }
    set({ dayLog: next })

    try {
      await db.dayLogs.put(next)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  resumeRoutine: async () => {
    const log = get().dayLog
    if (!log || log.session.pausedAt === undefined) return

    const next: DayLog = {
      ...log,
      session: resumeSession(log.session, Date.now()),
    }
    set({ dayLog: next })

    try {
      await db.dayLogs.put(next)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  applyMissedEntries: async (entries) => {
    const log = get().dayLog
    if (!log || entries.length === 0) return
    const known = new Set(log.entries.map((entry) => entry.taskId))
    const fresh = entries.filter((entry) => !known.has(entry.taskId))
    if (fresh.length === 0) return

    const next: DayLog = { ...log, entries: [...log.entries, ...fresh] }
    set({ dayLog: next })

    try {
      await db.dayLogs.put(next)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  loadChildLogs: async (childId) => {
    try {
      const logs = await db.dayLogs.where('childId').equals(childId).toArray()
      set((state) => ({ logsByChild: { ...state.logsByChild, [childId]: logs } }))
    } catch {
      set({ status: 'error' })
    }
  },

  setChildGoalStars: async (childId, stars) => {
    const child = get().children.find((profile) => profile.id === childId)
    if (!child) return

    const next: Child = {
      ...child,
      weeklyGoalStars: Math.max(0, Math.min(MAX_GOAL_STARS, Math.round(stars))),
    }
    set({
      children: get().children.map((profile) =>
        profile.id === childId ? next : profile,
      ),
    })

    try {
      await db.children.put(next)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  setChildRewardText: async (childId, text) => {
    const child = get().children.find((profile) => profile.id === childId)
    if (!child) return

    const next: Child = { ...child, goalRewardText: text.slice(0, 60) }
    set({
      children: get().children.map((profile) =>
        profile.id === childId ? next : profile,
      ),
    })

    try {
      await db.children.put(next)
      set({ savedAt: Date.now() })
    } catch {
      set({ status: 'error' })
    }
  },

  markGoalCelebrated: async (childId, week) => {
    const child = get().children.find((profile) => profile.id === childId)
    if (!child || child.goalCelebratedWeek === week) return

    const next: Child = { ...child, goalCelebratedWeek: week }
    set({
      children: get().children.map((profile) =>
        profile.id === childId ? next : profile,
      ),
    })

    try {
      await db.children.put(next)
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
