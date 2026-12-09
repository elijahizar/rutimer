/**
 * Motor de ejecución (PRD §4): resolución PURA de la rutina activa y la tarea
 * en curso a partir de un epoch. Sin DOM, ni store, ni timers: el loop de
 * 1 Hz vive en el hook; todo aquí es derivable desde `now` (catch-up y
 * restauración gratis tras una recarga).
 */
import type { Routine, RoutineTask } from '../types'
import { routineSpan, taskRange, type MinuteRange } from './routines'

/** Ventana de gracia de la rutina: ±30 min sobre su span (PRD US-5). */
export const GRACE_MINUTES = 30

export interface ActiveRoutine {
  routine: Routine
  /** 0 = rutina de hoy; 1 = rutina de ayer cuya ventana cruza medianoche. */
  dayOffset: 0 | 1
  span: MinuteRange
  /** Epoch ms del inicio programado (primera tarea) en el día asignado. */
  startedAtMs: number
}

export interface TaskWindow {
  task: RoutineTask
  startMs: number
  endMs: number
  remainingMs: number
  /** 0–1 de avance dentro de la ventana. */
  progress: number
}

export interface UpcomingTask {
  task: RoutineTask
  startsInMs: number
}

export interface UpcomingRoutine {
  routine: Routine
  startsAtMs: number
}

/**
 * Medianoche local del día asignado (hoy con `dayOffset = 0`, ayer con 1).
 * Exportada como base en ms de las ventanas de marcado (`lib/completion.ts`).
 */
export function midnightEpoch(now: number, dayOffset: 0 | 1): number {
  const date = new Date(now)
  date.setHours(0, 0, 0, 0)
  if (dayOffset === 1) date.setDate(date.getDate() - 1)
  return date.getTime()
}

/** Minutos (fraccionarios) desde la medianoche local del día asignado. */
function effectiveMinutes(now: number, dayOffset: 0 | 1): number {
  return (now - midnightEpoch(now, dayOffset)) / 60_000
}

/** Minutos (fraccionarios) desde la medianoche local de HOY. */
export function minutesSinceMidnight(now: number): number {
  return effectiveMinutes(now, 0)
}

/** Clave local `YYYY-MM-DD` del día asignado (para `DayLog`). */
export function dateKey(now: number, dayOffset: 0 | 1 = 0): string {
  const date = new Date(midnightEpoch(now, dayOffset))
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** Días de retención de `DayLog` antes de la purga al iniciar (PRD §5). */
export const LOG_RETENTION_DAYS = 180

/**
 * Corte de la purga: los `DayLog` con `date` ANTERIOR a esta clave se
 * borran al iniciar la app. Aritmética de calendario (`setDate`), nunca
 * resta de ms, para contar días exactos aunque cambie el horario (DST).
 */
export function purgeCutoffKey(now: number): string {
  const date = new Date(now)
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() - LOG_RETENTION_DAYS)
  return dateKey(date.getTime(), 0)
}

function isAssigned(routine: Routine, now: number, dayOffset: 0 | 1): boolean {
  const weekday = new Date(midnightEpoch(now, dayOffset)).getDay()
  if (!routine.days.includes(weekday)) return false
  return !routine.disabledDates.includes(dateKey(now, dayOffset))
}

/**
 * Rutina activa del niño: asignada a hoy (o a ayer si su ventana cruza la
 * medianoche) y dentro de `[span.start − 30, span.end + 30)`. Con varias
 * activas, gana la que empezó primero (PRD US-2).
 */
export function resolveActiveRoutine(
  now: number,
  routines: Routine[],
): ActiveRoutine | null {
  let best: ActiveRoutine | null = null

  for (const dayOffset of [0, 1] as const) {
    const minutes = effectiveMinutes(now, dayOffset)
    const midnight = midnightEpoch(now, dayOffset)

    for (const routine of routines) {
      if (!isAssigned(routine, now, dayOffset)) continue
      const span = routineSpan(routine)
      if (span === null) continue
      if (
        minutes < span.start - GRACE_MINUTES ||
        minutes >= span.end + GRACE_MINUTES
      ) {
        continue
      }

      const candidate: ActiveRoutine = {
        routine,
        dayOffset,
        span,
        startedAtMs: midnight + span.start * 60_000,
      }
      // Empieza antes quien tiene menor inicio absoluto (ayer < hoy).
      const startsEarlier =
        best === null ||
        candidate.span.start + candidate.dayOffset * 1440 <
          best.span.start + best.dayOffset * 1440
      if (startsEarlier) best = candidate
    }
  }

  return best
}

/**
 * Niños con rutina activa en `now` (selector de perfiles del Modo Niño,
 * PRD US-7): un niño aparece si ALGUNA de sus rutinas está en ventana.
 */
export function activeChildIds(now: number, routines: Routine[]): Set<string> {
  const byChild = new Map<string, Routine[]>()
  for (const routine of routines) {
    const list = byChild.get(routine.childId)
    if (list) list.push(routine)
    else byChild.set(routine.childId, [routine])
  }

  const active = new Set<string>()
  for (const [childId, childRoutines] of byChild) {
    if (resolveActiveRoutine(now, childRoutines) !== null) active.add(childId)
  }
  return active
}

/** Tarea en curso: la última ventana `[inicio, inicio + duración)` que cubre `now`. */
export function resolveTaskAt(
  now: number,
  active: ActiveRoutine,
): TaskWindow | null {
  const minutes = effectiveMinutes(now, active.dayOffset)
  const midnight = midnightEpoch(now, active.dayOffset)
  let current: TaskWindow | null = null

  for (const task of active.routine.tasks) {
    const range = taskRange(task)
    if (minutes < range.start || minutes >= range.end) continue
    // Solapes avisados en el editor: en ejecución gana la que empezó después.
    if (current !== null && range.start <= taskRange(current.task).start) {
      continue
    }
    const startMs = midnight + range.start * 60_000
    const endMs = midnight + range.end * 60_000
    current = {
      task,
      startMs,
      endMs,
      remainingMs: endMs - now,
      progress: (now - startMs) / (endMs - startMs),
    }
  }

  return current
}

/** Próxima tarea de la rutina activa que aún no empezó (pre-inicio o hueco). */
export function nextTaskInRoutine(
  now: number,
  active: ActiveRoutine,
): UpcomingTask | null {
  const minutes = effectiveMinutes(now, active.dayOffset)
  const midnight = midnightEpoch(now, active.dayOffset)
  let next: UpcomingTask | null = null

  for (const task of active.routine.tasks) {
    const range = taskRange(task)
    if (range.start <= minutes) continue
    if (next !== null && range.start >= taskRange(next.task).start) continue
    next = {
      task,
      startsInMs: midnight + range.start * 60_000 - now,
    }
  }

  return next
}

/**
 * Para el dashboard en idle: rutina de HOY cuyo span aún está por empezar.
 * Las rutinas de días futuros no se anuncian (sin fecha, no hay hora que
 * mostrar con confianza).
 */
export function nextRoutineToday(
  now: number,
  routines: Routine[],
): UpcomingRoutine | null {
  const minutes = effectiveMinutes(now, 0)
  const midnight = midnightEpoch(now, 0)
  let next: UpcomingRoutine | null = null

  for (const routine of routines) {
    if (!isAssigned(routine, now, 0)) continue
    const span = routineSpan(routine)
    if (span === null || span.start <= minutes) continue
    if (next !== null && span.start >= routineSpan(next.routine)!.start) {
      continue
    }
    next = { routine, startsAtMs: midnight + span.start * 60_000 }
  }

  return next
}

/** `mm:ss` para la cuenta atrás; valores negativos se saturan a `00:00`. */
export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}
