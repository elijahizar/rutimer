/**
 * Marcado de tareas del niño (PRD §4, issue #7): PURA, sin DOM ni store.
 *
 * Ventana de aceptación de una tarea T: `[inicio, fin)` cuenta como
 * `on_time`; el marcado se sigue aceptando como `late` hasta el fin de la
 * ventana de la tarea SIGUIENTE (la última tarea solo acepta en su propia
 * ventana). Vencida la aceptación sin marcar → `missed`, inferido por el
 * llamador tick a tick; `untracked` marca las ventanas que pasaron antes de
 * que esta sesión observara la rutina (catch-up, PRD US-12).
 */
import { midnightEpoch, type ActiveRoutine } from './engine'
import { taskRange } from './routines'
import type { DayLogEntry, RoutineTask } from '../types'

export type MarkStatus = 'on_time' | 'late'

export interface MarkableTask {
  task: RoutineTask
  status: MarkStatus
}

interface AcceptanceWindow {
  task: RoutineTask
  startMs: number
  endMs: number
  /** Fin de la aceptación: fin de la ventana siguiente o de la propia. */
  deadlineMs: number
}

/** Ventanas de aceptación de la rutina activa, ordenadas por inicio. */
function acceptanceWindows(
  now: number,
  active: ActiveRoutine,
): AcceptanceWindow[] {
  const midnight = midnightEpoch(now, active.dayOffset)
  const sorted = [...active.routine.tasks].sort(
    (a, b) => a.startMinutes - b.startMinutes,
  )

  return sorted.map((task, index) => {
    const range = taskRange(task)
    const startMs = midnight + range.start * 60_000
    const endMs = midnight + range.end * 60_000
    const next = sorted
      .slice(index + 1)
      .find((candidate) => candidate.startMinutes > task.startMinutes)
    const nextEndMs = next
      ? midnight + taskRange(next).end * 60_000
      : endMs
    return { task, startMs, endMs, deadlineMs: Math.max(endMs, nextEndMs) }
  })
}

/**
 * Tarea que acepta «¡Hecho!» en `now`: sin marcar y dentro de su aceptación.
 * Con varias candidatas gana la de inicio MÁS RECIENTE (el botón reporta la
 * tarea que el niño está viendo); la anterior sigue aceptando «Hecho» en los
 * huecos o una vez marcada la actual.
 */
export function markableTaskAt(
  now: number,
  active: ActiveRoutine,
  markedTaskIds: ReadonlySet<string>,
): MarkableTask | null {
  let best: MarkableTask | null = null
  let bestStartMs = Number.NEGATIVE_INFINITY

  for (const window of acceptanceWindows(now, active)) {
    if (markedTaskIds.has(window.task.id)) continue
    if (now < window.startMs || now >= window.deadlineMs) continue
    if (window.startMs >= bestStartMs) {
      bestStartMs = window.startMs
      best = {
        task: window.task,
        status: now < window.endMs ? 'on_time' : 'late',
      }
    }
  }

  return best
}

/**
 * Entradas `missed` nuevas: tareas sin marcar cuya aceptación ya venció.
 * `untracked: true` si vencieron antes de que esta sesión observara la
 * rutina (`firstSeenAtMs`); `0` lo trata como sesión siempre presente.
 */
export function inferMissed(
  now: number,
  active: ActiveRoutine,
  entries: ReadonlyArray<DayLogEntry>,
  firstSeenAtMs: number,
): DayLogEntry[] {
  const markedTaskIds = new Set(entries.map((entry) => entry.taskId))
  const missed: DayLogEntry[] = []

  for (const window of acceptanceWindows(now, active)) {
    if (markedTaskIds.has(window.task.id)) continue
    if (now < window.deadlineMs) continue
    missed.push({
      taskId: window.task.id,
      status: 'missed',
      untracked: firstSeenAtMs > 0 && window.deadlineMs <= firstSeenAtMs,
      starsAwarded: 0,
    })
  }

  return missed
}

/** Estrellas del día: suma de `starsAwarded` de todas las entradas. */
export function starsEarned(entries: ReadonlyArray<DayLogEntry>): number {
  return entries.reduce((total, entry) => total + entry.starsAwarded, 0)
}
