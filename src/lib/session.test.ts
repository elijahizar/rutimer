import { describe, expect, it } from 'vitest'
import type { RoutineSession } from '../types'
import { isPaused, pauseSession, resumeSession, sessionClock } from './session'

/** Martes 2026-12-08 a las HH:MM locales, como epoch ms. */
function t(hour: number, minute: number): number {
  const date = new Date(2026, 11, 8)
  date.setHours(hour, minute, 0, 0)
  return date.getTime()
}

const STARTED: RoutineSession = { startedAt: t(7, 0) }

describe('sessionClock', () => {
  it('sin sesión (o sin pausas) el reloj efectivo es el real', () => {
    expect(sessionClock(null, t(7, 2))).toBe(t(7, 2))
    expect(sessionClock(STARTED, t(7, 2))).toBe(t(7, 2))
  })

  it('en pausa el reloj queda congelado en el instante de la pausa', () => {
    const session = pauseSession(STARTED, t(7, 2))
    expect(sessionClock(session, t(7, 30))).toBe(t(7, 2))
    expect(sessionClock(session, t(23, 0))).toBe(t(7, 2))
  })

  it('reanudada, el reloj continúa descontando el tiempo pausado', () => {
    // Pausa 07:02 → 07:12 (10 min): a las 07:20 el motor ve las 07:10.
    const session = resumeSession(pauseSession(STARTED, t(7, 2)), t(7, 12))
    expect(sessionClock(session, t(7, 20))).toBe(t(7, 10))
  })

  it('varias pausas acumulan su duración completa', () => {
    let session = STARTED
    session = resumeSession(pauseSession(session, t(7, 2)), t(7, 12)) // 10 min
    session = resumeSession(pauseSession(session, t(7, 20)), t(7, 23)) // 3 min
    expect(sessionClock(session, t(7, 33))).toBe(t(7, 20))
  })
})

describe('pauseSession / resumeSession', () => {
  it('isPaused refleja el estado y ambas son idempotentes', () => {
    const paused = pauseSession(STARTED, t(7, 2))
    expect(isPaused(paused)).toBe(true)
    expect(pauseSession(paused, t(7, 5))).toBe(paused)

    const resumed = resumeSession(paused, t(7, 12))
    expect(isPaused(resumed)).toBe(false)
    expect(resumeSession(resumed, t(7, 15))).toBe(resumed)
    expect(resumed.resumedAt).toBe(t(7, 12))
  })

  it('reanudar acumula pausedMs y limpia pausedAt (persistible en DayLog)', () => {
    const resumed = resumeSession(pauseSession(STARTED, t(7, 2)), t(7, 12))
    expect(resumed.pausedAt).toBeUndefined()
    expect(resumed.pausedMs).toBe(10 * 60_000)
  })
})
