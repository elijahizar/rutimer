/**
 * Modelo de dominio — sigue la sección 4 del PRD (docs/PRD.md).
 * Horas de tarea: minutos desde medianoche (enteros).
 */

export type ParentGateMode = 'pin' | 'math'

export type TaskStatus = 'on_time' | 'late' | 'missed' | 'skipped'

export interface Child {
  id: string
  name: string
  avatarId: string
  weeklyGoalStars: number
  goalRewardText?: string
  ttsVoiceId?: string
  /** Lunes ('YYYY-MM-DD') de la última semana con meta celebrada (ADR-0007). */
  goalCelebratedWeek?: string
}

export interface RoutineTask {
  id: string
  name: string
  iconId: string
  /** Minutos desde medianoche, 0–1439. */
  startMinutes: number
  /**
   * Duración (minutos) copiada de `suggestedMinutes` de la biblioteca al
   * crear la tarea (snapshot, ADR-0003). Define su ventana y los avisos
   * de solapamiento.
   */
  durationMinutes: number
  soundPresetId?: string
  useTTS: boolean
}

export interface Routine {
  id: string
  childId: string
  name: string
  iconId: string
  /** Plantilla de origen, para impedir duplicados por niño. */
  templateId?: string
  /** Días de la semana, índices de `Date.getDay()` (0 = domingo … 6 = sábado). */
  days: number[]
  /** Fechas concretas desactivadas (`YYYY-MM-DD`). */
  disabledDates: string[]
  tasks: RoutineTask[]
}

export interface DayLogEntry {
  taskId: string
  status: TaskStatus
  /** Epoch ms del marcado por el niño, si existe. */
  markedAt?: number
  /** true = catch-up: la app no estaba abierta cuando pasó la ventana. */
  untracked: boolean
  starsAwarded: 0 | 1
}

export interface RoutineSession {
  startedAt: number
  /** Epoch real en que se pausó; definido ⇒ la rutina está en pausa. */
  pausedAt?: number
  resumedAt?: number
  /** Ms acumulados en pausas ya reanudadas: desplaza el reloj efectivo (ADR-0006). */
  pausedMs?: number
}

export interface DayLog {
  /** `${childId}:${date}` */
  id: string
  childId: string
  /** `YYYY-MM-DD` */
  date: string
  routineId: string
  entries: DayLogEntry[]
  session: RoutineSession
}

export interface Volumes {
  /** 0–1 */
  sfx: number
  /** 0–1 */
  voice: number
}

export interface Settings {
  id: string
  /** SHA-256 del PIN combinado con `pinSalt`; nunca se guarda el PIN en claro. */
  pinHash?: string
  /** Salt aleatorio (hex) usado para calcular `pinHash`. */
  pinSalt?: string
  ttsVoiceId?: string
  volumes: Volumes
  /** Minutos antes del fin de tarea para pre-avisos. */
  warningsMin: number[]
  parentGateMode: ParentGateMode
  lastChildId?: string
}

export const DEFAULT_SETTINGS: Omit<Settings, 'id'> = {
  volumes: { sfx: 0.8, voice: 0.9 },
  warningsMin: [5, 1],
  parentGateMode: 'pin',
}
