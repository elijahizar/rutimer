import { describe, expect, it } from 'vitest'
import type { DayLog, DayLogEntry } from '../types'
import { dateKey } from './engine'
import {
  evaluateDay,
  streakInfo,
  weekDays,
  weekKey,
  weekStartMs,
  weeklyStars,
} from './week'

/**
 * Semana de pruebas: lunes 2026-12-07 → domingo 2026-12-13.
 * `now` cae el martes 2026-12-08 (mismo fixture que engine.test.ts).
 */
function t(hour: number, minute: number, dayOffset = 0): number {
  const date = new Date(2026, 11, 8 + dayOffset)
  date.setHours(hour, minute, 0, 0)
  return date.getTime()
}

const MONDAY = t(12, 0, -1)
const SUNDAY = t(12, 0, 5)

function entry(
  taskId: string,
  status: DayLogEntry['status'],
  extra: Partial<DayLogEntry> = {},
): DayLogEntry {
  return { taskId, status, untracked: false, starsAwarded: 0, ...extra }
}

function log(childId: string, date: string, entries: DayLogEntry[]): DayLog {
  return {
    id: `${childId}:${date}`,
    childId,
    date,
    routineId: 'r',
    entries,
    session: { startedAt: 0 },
  }
}

describe('weekStartMs / weekKey', () => {
  it('el lunes a las 00:00 es el inicio de cualquier día de su semana', () => {
    const mondayMidnight = new Date(2026, 11, 7).setHours(0, 0, 0, 0)
    expect(weekStartMs(MONDAY)).toBe(mondayMidnight)
    expect(weekStartMs(t(23, 59, 5))).toBe(mondayMidnight)
    // Lunes en la madrugada: su propio inicio.
    expect(weekStartMs(new Date(2026, 11, 7).setHours(0, 0, 1))).toBe(
      mondayMidnight,
    )
  })

  it('el domingo pertenece a la semana del lunes anterior', () => {
    // Domingo 2026-12-13 → lunes 07; domingo 2027-01-03 → lunes 2026-12-28.
    const sunday2027 = new Date(2027, 0, 3).setHours(15, 0, 0, 0)
    expect(weekStartMs(sunday2027)).toBe(new Date(2026, 11, 28).setHours(0, 0, 0, 0))
  })

  it('weekKey es el YYYY-MM-DD del lunes', () => {
    expect(weekKey(MONDAY)).toBe('2026-12-07')
    expect(weekKey(SUNDAY)).toBe('2026-12-07')
  })
})

describe('weeklyStars', () => {
  const child = 'c'

  it('solo suma los logs de esta semana (se reinicia sola el lunes)', () => {
    const thisWeek = log(child, '2026-12-07', [
      entry('a', 'on_time', { starsAwarded: 1 }),
      entry('b', 'on_time', { starsAwarded: 1 }),
    ])
    const lastWeek = log(child, '2026-12-06', [
      entry('a', 'on_time', { starsAwarded: 1 }),
    ])
    expect(weeklyStars(t(10, 0), [thisWeek, lastWeek], null)).toBe(2)
  })

  it('el log de hoy en vivo sustituye al almacenado (sin doble conteo)', () => {
    const storedToday = log(child, '2026-12-08', [
      entry('a', 'on_time', { starsAwarded: 1 }),
    ])
    const liveToday: DayLog = {
      ...storedToday,
      entries: [
        entry('a', 'on_time', { starsAwarded: 1 }),
        entry('b', 'on_time', { starsAwarded: 1 }),
      ],
    }
    expect(weeklyStars(t(10, 0), [storedToday], liveToday)).toBe(2)
  })

  it('sin log vivo se usa el log de hoy almacenado', () => {
    const storedToday = log(child, '2026-12-08', [
      entry('a', 'on_time', { starsAwarded: 1 }),
    ])
    expect(weeklyStars(t(10, 0), [storedToday], null)).toBe(1)
  })

  it('un log vivo de otra fecha (p. ej. día anterior cruzando medianoche) se ignora', () => {
    const storedToday = log(child, '2026-12-08', [
      entry('a', 'on_time', { starsAwarded: 1 }),
    ])
    const staleLive = log(child, '2026-12-07', [
      entry('z', 'on_time', { starsAwarded: 1 }),
    ])
    expect(weeklyStars(t(0, 5), [storedToday], staleLive)).toBe(1)
  })
})

describe('evaluateDay', () => {
  it('≥ 80 % con ceil: 4 de 5 a tiempo es éxito, 3 de 4 no', () => {
    const four = ['a', 'b', 'c', 'd'].map((id) =>
      entry(id, id === 'd' ? 'late' : 'on_time'),
    )
    // 3 a tiempo de 4 evaluables: exige ceil(3.2) = 4.
    expect(evaluateDay(four).success).toBe(false)

    const five = [...four, entry('e', 'on_time')]
    // 4 a tiempo de 5 evaluables: exige ceil(4) = 4.
    expect(evaluateDay(five)).toMatchObject({ onTime: 4, evaluable: 5, success: true })

    const three = five.slice(1) // b, c, e a tiempo y d tarde: 3 de 5
    expect(evaluateDay(three).success).toBe(false)
  })

  it('ceil(0.8×N): con 6 tareas se exigen 5 a tiempo', () => {
    const five = ['a', 'b', 'c', 'd', 'e'].map((id) => entry(id, 'on_time'))
    const day = [...five, entry('f', 'missed')]
    expect(evaluateDay(day)).toMatchObject({ onTime: 5, evaluable: 6, success: true })
  })

  it('skipped y missed untracked no cuentan (no rompen la racha)', () => {
    const day = [
      entry('a', 'on_time'),
      entry('b', 'skipped'),
      entry('c', 'missed', { untracked: true }),
    ]
    expect(evaluateDay(day)).toMatchObject({ onTime: 1, evaluable: 1, success: true })
  })

  it('un missed real (con seguimiento) sí es un fallo', () => {
    const day = [entry('a', 'on_time'), entry('b', 'missed')]
    expect(evaluateDay(day).success).toBe(false)
  })

  it('día vacío o todo excluido: neutral (no cuenta ni rompe)', () => {
    expect(evaluateDay([]).neutral).toBe(true)
    expect(
      evaluateDay([entry('a', 'skipped'), entry('b', 'missed', { untracked: true })])
        .neutral,
    ).toBe(true)
  })
})

describe('streakInfo', () => {
  const child = 'c'

  function dayLog(
    dayOffset: number,
    entries: DayLogEntry[],
  ): DayLog {
    return log(child, dateKey(t(12, 0, dayOffset), 0), entries)
  }

  function successDay(onTime: number, extra: DayLogEntry[] = []): DayLog {
    return dayLog(
      -1,
      [
        ...Array.from({ length: onTime }, (_, i) => entry(`ok${i}`, 'on_time')),
        ...extra,
      ],
    )
  }

  it('cuenta días de éxito consecutivos hasta hoy', () => {
    const yesterday = successDay(2)
    const today = dayLog(0, [entry('x', 'on_time'), entry('y', 'on_time')])
    expect(streakInfo(t(10, 0), [yesterday, today])).toEqual({ current: 2, best: 2 })
  })

  it('un día con fallo hoy corta la racha actual (evaluación en vivo)', () => {
    const yesterday = successDay(2)
    const today = dayLog(0, [entry('x', 'on_time'), entry('y', 'missed')])
    expect(streakInfo(t(10, 0), [yesterday, today]).current).toBe(0)
    expect(streakInfo(t(10, 0), [yesterday, today]).best).toBe(1)
  })

  it('los días sin log o neutros no rompen la racha', () => {
    // Viernes 04 éxito, sábado 05 sin uso, domingo 06 neutro (todo
    // saltado), lunes 07 y martes 08 (hoy) con éxito: racha de 3.
    const friday = dayLog(-4, [entry('a', 'on_time'), entry('b', 'on_time')])
    const sundayNeutral = dayLog(-2, [entry('s', 'skipped')])
    const monday = dayLog(-1, [entry('a', 'on_time'), entry('b', 'on_time')])
    const tuesday = dayLog(0, [entry('a', 'on_time'), entry('b', 'on_time')])
    expect(
      streakInfo(t(10, 0), [friday, sundayNeutral, monday, tuesday]),
    ).toEqual({ current: 3, best: 3 })
  })

  it('mejor racha conserva un pico histórico aunque la actual se rompa', () => {
    const days = [
      dayLog(-10, [entry('a', 'on_time'), entry('b', 'on_time')]),
      dayLog(-9, [entry('a', 'on_time'), entry('b', 'on_time')]),
      dayLog(-8, [entry('a', 'on_time'), entry('b', 'missed')]),
      dayLog(-7, [entry('a', 'on_time'), entry('b', 'on_time')]),
    ]
    expect(streakInfo(t(10, 0), days)).toEqual({ current: 1, best: 2 })
  })
})

describe('weekDays', () => {
  it('devuelve lunes→domingo marcando hoy y el futuro', () => {
    const today = log('c', '2026-12-08', [])
    const days = weekDays(t(10, 0), [today])
    expect(days.map((day) => day.date)).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ])
    expect(days[1]).toMatchObject({ isToday: true, isFuture: false })
    expect(days[0]).toMatchObject({ isToday: false, isFuture: false })
    expect(days[2]).toMatchObject({ isFuture: true })
    expect(days[1].log).toBe(today)
    expect(days[0].log).toBeNull()
  })
})
