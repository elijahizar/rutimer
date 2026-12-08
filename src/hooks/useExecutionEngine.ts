import { useEffect, useMemo, useState } from 'react'
import {
  activeChildIds,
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
import { sessionClock } from '../lib/session'
import { useAppStore } from '../stores/app'

export interface EngineSnapshot {
  /** Reloj EFECTIVO (congelado en pausa; descontando `pausedMs` si no). */
  now: number
  active: ActiveRoutine | null
  /** null en pre-inicio, hueco entre tareas o gracia posterior. */
  currentTask: TaskWindow | null
  /** Solo fuera de la ventana de la tarea actual (pre-inicio o hueco). */
  nextTask: UpcomingTask | null
  /** Solo en idle: próxima rutina de hoy por empezar. */
  nextRoutineToday: UpcomingRoutine | null
  /** true si la rutina activa está en pausa (reloj congelado, ADR-0006). */
  paused: boolean
  /**
   * true cuando el `DayLog` de la rutina activa ya está cargado: hasta
   * entonces no sabemos si hay pausa (las señales esperan).
   */
  sessionReady: boolean
}

/**
 * Loop de 1 Hz anclado al reloj del sistema: cada tick RECALCULA desde
 * `Date.now()` (nunca contadores acumulativos), así el catch-up y la
 * restauración tras recargar salen gratis (PRD §4). Exportado para que el
 * Modo Niño resuelva los niños activos ANTES de elegir perfil (US-7).
 */
export function useNowTick(): number {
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
  const dayLog = useAppStore((state) => state.dayLog)
  const ensureDayLog = useAppStore((state) => state.ensureDayLog)
  const realNow = useNowTick()

  const childRoutines = useMemo(
    () => (childId ? routines.filter((routine) => routine.childId === childId) : []),
    [routines, childId],
  )

  const snapshot = useMemo<EngineSnapshot>(() => {
    // Paso 1: rutina activa con el reloj REAL (así se carga el DayLog del
    // día y, con él, la sesión persistida del niño).
    const realActive = resolveActiveRoutine(realNow, childRoutines)
    const session =
      realActive &&
      dayLog &&
      dayLog.childId === childId &&
      dayLog.date === dateKey(realNow, realActive.dayOffset)
        ? dayLog.session
        : null

    // Paso 2: reloj EFECTIVO de la sesión (pausa congelada o pausas
    // acumuladas) y re-resolución con él: pausar extiende la rutina.
    const now = sessionClock(session, realNow)
    const active = session
      ? resolveActiveRoutine(now, childRoutines)
      : realActive
    const currentTask = active ? resolveTaskAt(now, active) : null
    return {
      now,
      active,
      currentTask,
      nextTask:
        active && !currentTask ? nextTaskInRoutine(now, active) : null,
      nextRoutineToday: active ? null : nextRoutineToday(now, childRoutines),
      paused: session?.pausedAt !== undefined,
      sessionReady: session !== null,
    }
  }, [realNow, childRoutines, dayLog, childId])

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

/**
 * Niños con rutina activa en el reloj real (US-7): alimenta el selector
 * de perfiles del Modo Niño antes de montar el motor de un niño concreto.
 */
export function useActiveChildIds(): Set<string> {
  const routines = useAppStore((state) => state.routines)
  const now = useNowTick()
  return useMemo(() => activeChildIds(now, routines), [now, routines])
}
