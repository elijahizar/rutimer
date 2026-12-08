/**
 * Cálculos puros sobre rutinas: ventanas de tareas, avisos de solapamiento
 * intra-rutina y conflictos entre rutinas del mismo niño (PRD US-2).
 * Sin DOM ni store: testeable con vitest.
 */
import type { Routine, RoutineTask } from '../types'
import { getSuggestedMinutesByIcon } from '../data/tasks'

export interface MinuteRange {
  start: number
  end: number
}

/**
 * Ventana de una tarea: `[inicio, inicio + duración)`. Lineal: una tarea que
 * termina pasada la medianoche simplemente extiende su fin más allá de 1439.
 */
export function taskRange(task: RoutineTask): MinuteRange {
  return {
    start: task.startMinutes,
    end: task.startMinutes + task.durationMinutes,
  }
}

/**
 * Ids de tareas cuya ventana se cruza con la de otra tarea de la misma
 * rutina. Tocar el límite exacto (inicio == fin de la otra) NO cuenta:
 * es encadenar tareas, no solaparlas.
 */
export function findOverlappingTaskIds(tasks: RoutineTask[]): Set<string> {
  const overlapping = new Set<string>()
  for (let i = 0; i < tasks.length; i += 1) {
    for (let j = i + 1; j < tasks.length; j += 1) {
      const a = taskRange(tasks[i])
      const b = taskRange(tasks[j])
      if (Math.max(a.start, b.start) < Math.min(a.end, b.end)) {
        overlapping.add(tasks[i].id)
        overlapping.add(tasks[j].id)
      }
    }
  }
  return overlapping
}

/** Span de la rutina: de su primera tarea al fin de su última. `null` si no tiene tareas. */
export function routineSpan(routine: Routine): MinuteRange | null {
  if (routine.tasks.length === 0) return null
  const ranges = routine.tasks.map(taskRange)
  return {
    start: Math.min(...ranges.map((range) => range.start)),
    end: Math.max(...ranges.map((range) => range.end)),
  }
}

/**
 * Para cada rutina, las demás rutinas del mismo niño con algún día en común
 * cuyo span horario se cruza. Simétrico: si A conflicta con B, ambas
 * aparecen en el mapa.
 */
export function findRoutineConflicts(
  routines: Routine[],
): Map<string, Routine[]> {
  const conflicts = new Map<string, Routine[]>()

  for (let i = 0; i < routines.length; i += 1) {
    for (let j = i + 1; j < routines.length; j += 1) {
      const a = routines[i]
      const b = routines[j]
      if (a.childId !== b.childId) continue
      if (!a.days.some((day) => b.days.includes(day))) continue

      const spanA = routineSpan(a)
      const spanB = routineSpan(b)
      if (spanA === null || spanB === null) continue
      if (Math.max(spanA.start, spanB.start) < Math.min(spanA.end, spanB.end)) {
        pushConflict(conflicts, a.id, b)
        pushConflict(conflicts, b.id, a)
      }
    }
  }

  return conflicts
}

function pushConflict(
  conflicts: Map<string, Routine[]>,
  routineId: string,
  other: Routine,
): void {
  const existing = conflicts.get(routineId)
  if (existing) {
    existing.push(other)
  } else {
    conflicts.set(routineId, [other])
  }
}

/**
 * Hora sugerida para una tarea nueva: el fin de la última ventana de la
 * rutina (u 08:00 si aún no hay tareas).
 */
export function suggestTaskStart(tasks: RoutineTask[]): number {
  if (tasks.length === 0) return 8 * 60
  const latestEnd = Math.max(
    ...tasks.map((task) => task.startMinutes + task.durationMinutes),
  )
  return Math.min(1439, latestEnd)
}

/** Duración de rescate cuando ni el icono está en la biblioteca. */
const FALLBACK_MINUTES = 5

/**
 * Repara rutinas guardadas antes de #4, cuando `durationMinutes` no existía
 * (llega `undefined` de IndexedDB y envenena `Math.max` con NaN). El
 * snapshot se recupera por icono (único por entrada de biblioteca); si el
 * icono no es de biblioteca, 5 minutos. Devuelve la MISMA referencia si no
 * hay nada que reparar, para poder detectar filas cambiadas en el arranque.
 */
export function normalizeRoutine(routine: Routine): Routine {
  if (routine.tasks.every((task) => Number.isFinite(task.durationMinutes))) {
    return routine
  }
  return {
    ...routine,
    tasks: routine.tasks.map((task) =>
      Number.isFinite(task.durationMinutes)
        ? task
        : {
            ...task,
            durationMinutes:
              getSuggestedMinutesByIcon(task.iconId) ?? FALLBACK_MINUTES,
          },
    ),
  }
}
