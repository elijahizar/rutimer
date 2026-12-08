/**
 * Sesión de ejecución por niño (PRD §4, issue #8): PURA, sin DOM ni store.
 *
 * La pausa congela el reloj efectivo de la rutina: mientras `pausedAt` está
 * definido, el motor ve `pausedAt` (nada avanza, nada vence, ninguna señal
 * se dispara); al reanudar, el reloj continúa exactamente donde quedó
 * descontando el tiempo total pausado (`pausedMs`). El estado vive en
 * `DayLog.session`, así la recarga lo restaura gratis (ADR-0006).
 */
import type { RoutineSession } from '../types'

/**
 * Reloj efectivo del motor: congelado en `pausedAt` si hay pausa activa;
 * si no, el reloj real menos todo el tiempo pausado acumulado.
 */
export function sessionClock(
  session: RoutineSession | null | undefined,
  realNow: number,
): number {
  if (!session) return realNow
  if (session.pausedAt !== undefined) return session.pausedAt
  return realNow - (session.pausedMs ?? 0)
}

/** Sesión en pausa (reloj congelado, señales suspendidas). */
export function isPaused(session: RoutineSession | null | undefined): boolean {
  return session?.pausedAt !== undefined
}

/** Pausa la sesión en `at` (epoch real); idempotente si ya estaba en pausa. */
export function pauseSession(
  session: RoutineSession,
  at: number,
): RoutineSession {
  if (session.pausedAt !== undefined) return session
  return { ...session, pausedAt: at, resumedAt: undefined }
}

/**
 * Reanuda en `at` (epoch real): acumula la duración de la pausa y el reloj
 * continúa desde donde se congeló. Idempotente si no estaba en pausa.
 */
export function resumeSession(
  session: RoutineSession,
  at: number,
): RoutineSession {
  if (session.pausedAt === undefined) return session
  return {
    ...session,
    pausedAt: undefined,
    resumedAt: at,
    pausedMs: (session.pausedMs ?? 0) + (at - session.pausedAt),
  }
}
