import { useEffect, useMemo, useState } from 'react'
import {
  dateKey,
  nextRoutineToday,
  nextTaskInRoutine,
  resolveActiveRoutine,
  resolveTaskAt,
  type ActiveRoutine,
  type TaskWindow,
  type UpcomingRoutine,
  type UpcomingTask,
} from '../lib/engine'
import { useAppStore } from '../stores/app'

export interface EngineSnapshot {
  now: number
  active: ActiveRoutine | null
  /** null en pre-inicio, hueco entre tareas o gracia posterior. */
  currentTask: TaskWindow | null
  /** Solo fuera de la ventana de la tarea actual (pre-inicio o hueco). */
  nextTask: UpcomingTask | null
  /** Solo en idle: próxima rutina de hoy por empezar. */
  nextRoutineToday: UpcomingRoutine | null
}

/**
 * Loop de 1 Hz anclado al reloj del sistema: cada tick RECALCULA desde
 * `Date.now()` (nunca contadores acumulativos), así el catch-up y la
 * restauración tras recargar salen gratis (PRD §4).
 */
function useNowTick(): number {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    const onVisibility = () => {
      // Recalculo inmediato al volver a la app (los timers se ralentizan
      // en segundo plano; el ancla es el reloj, no el intervalo).
      if (document.visibilityState === 'visible') setNow(Date.now())
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return now
}

/** Motor de ejecución de las rutinas de un niño. Sin niño → todo idle. */
export function useExecutionEngine(childId: string | undefined): EngineSnapshot {
  const routines = useAppStore((state) => state.routines)
  const ensureDayLog = useAppStore((state) => state.ensureDayLog)
  const now = useNowTick()

  const childRoutines = useMemo(
    () => (childId ? routines.filter((routine) => routine.childId === childId) : []),
    [routines, childId],
  )

  const snapshot = useMemo<EngineSnapshot>(() => {
    const active = resolveActiveRoutine(now, childRoutines)
    const currentTask = active ? resolveTaskAt(now, active) : null
    return {
      now,
      active,
      currentTask,
      nextTask:
        active && !currentTask ? nextTaskInRoutine(now, active) : null,
      nextRoutineToday: active ? null : nextRoutineToday(now, childRoutines),
    }
  }, [now, childRoutines])

  const activeRoutineId = snapshot.active?.routine.id
  const activeDayOffset = snapshot.active?.dayOffset
  const activeStartedAt = snapshot.active?.startedAtMs

  // Estado serializable: al resolverse una rutina activa se asegura el
  // DayLog del día (idempotente) y se anota cuándo lo observó esta sesión
  // (separa `missed` con ventana viva de `untracked`); la recarga restaura.
  useEffect(() => {
    if (!childId || activeRoutineId === undefined || activeDayOffset === undefined) {
      return
    }
    void ensureDayLog(
      childId,
      dateKey(Date.now(), activeDayOffset),
      activeRoutineId,
      activeStartedAt ?? Date.now(),
      Date.now(),
    )
  }, [childId, activeRoutineId, activeDayOffset, activeStartedAt, ensureDayLog])

  return snapshot
}
