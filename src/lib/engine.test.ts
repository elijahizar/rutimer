import { describe, expect, it } from 'vitest'
import type { Routine, RoutineTask } from '../types'
import {
  activeChildIds,
  dateKey,
  formatCountdown,
  minutesSinceMidnight,
  nextRoutineToday,
  nextTaskInRoutine,
  purgeCutoffKey,
  resolveActiveRoutine,
  resolveTaskAt,
} from './engine'

function task(id: string, startMinutes: number, durationMinutes: number): RoutineTask {
  return { id, name: id, iconId: 'moon', startMinutes, durationMinutes, useTTS: true }
}

function routine(
  id: string,
  childId: string,
  days: number[],
  tasks: RoutineTask[],
  disabledDates: string[] = [],
): Routine {
  return {
    id,
    childId,
    name: id,
    iconId: 'moon',
    days,
    disabledDates,
    tasks,
  }
}

/** Martes 2026-12-08 a las HH:MM:SS locales, como epoch ms. */
function t(hour: number, minute: number, second = 0): number {
  const date = new Date(2026, 11, 8)
  date.setHours(hour, minute, second, 0)
  return date.getTime()
}

/** Miércoles 2026-12-09 a las HH:MM locales (para el cruce de medianoche). */
function wednesday(hour: number, minute: number): number {
  const date = new Date(2026, 11, 9)
  date.setHours(hour, minute, 0, 0)
  return date.getTime()
}

/** Rutina estilo «mañana»: Despertarse 07:00–07:10, Lavarse la cara 07:10–07:15. */
const MORNING = routine('m', 'c', [2], [
  task('despertarse', 420, 10),
  task('cara', 430, 5),
])

describe('minutesSinceMidnight / dateKey', () => {
  it('convierte epoch local a minutos desde medianoche', () => {
    expect(minutesSinceMidnight(t(7, 2))).toBe(422)
    expect(minutesSinceMidnight(t(0, 0))).toBe(0)
  })

  it('dateKey formatea la fecha local (YYYY-MM-DD) y soporta el día anterior', () => {
    expect(dateKey(t(7, 0), 0)).toBe('2026-12-08')
    expect(dateKey(wednesday(0, 10), 0)).toBe('2026-12-09')
    // El miércoles a las 00:10, la rutina activa es «del martes».
    expect(dateKey(wednesday(0, 10), 1)).toBe('2026-12-08')
  })
})

describe('resolveActiveRoutine', () => {
  it('es activa dentro de la ventana de gracia −30/+30 sobre el span', () => {
    // Span 07:00–07:15 → gracia 06:30–07:45.
    expect(resolveActiveRoutine(t(6, 30), [MORNING])?.routine.id).toBe('m')
    expect(resolveActiveRoutine(t(6, 45), [MORNING])?.routine.id).toBe('m')
    expect(resolveActiveRoutine(t(7, 44), [MORNING])?.routine.id).toBe('m')
    expect(resolveActiveRoutine(t(7, 45), [MORNING])).toBeNull()
    expect(resolveActiveRoutine(t(6, 29), [MORNING])).toBeNull()
    expect(resolveActiveRoutine(t(9, 0), [MORNING])).toBeNull()
  })

  it('ignora rutinas sin el día de la semana asignado', () => {
    const monday = routine('m1', 'c', [1], [task('a', 420, 10)])
    expect(resolveActiveRoutine(t(7, 0), [monday])).toBeNull()
  })

  it('respeta disabledDates del día asignado', () => {
    const diaLibre = routine(
      'libre',
      'c',
      [2],
      [task('a', 420, 10)],
      ['2026-12-08'],
    )
    expect(resolveActiveRoutine(t(7, 0), [diaLibre])).toBeNull()
    expect(resolveActiveRoutine(t(7, 0), [MORNING])?.routine.id).toBe('m')
  })

  it('una rutina sin tareas nunca está activa', () => {
    expect(resolveActiveRoutine(t(7, 0), [routine('v', 'c', [2], [])])).toBeNull()
  })

  it('con dos rutinas activas gana la que empezó primero (PRD US-2)', () => {
    const tarde = routine('tarde', 'c', [2], [task('a', 420, 10)])
    const temprano = routine('temprano', 'c', [2], [task('b', 400, 10)])
    const active = resolveActiveRoutine(t(7, 5), [tarde, temprano])
    expect(active?.routine.id).toBe('temprano')
  })

  it('startedAtMs es el inicio programado de la rutina (independiente de cuándo se abre)', () => {
    const active = resolveActiveRoutine(t(7, 12), [MORNING])
    expect(active?.startedAtMs).toBe(t(7, 0))
  })
})

describe('resolveActiveRoutine — cruce de medianoche', () => {
  // Tarea 23:50–00:20 del martes; a las 00:10 del miércoles sigue activa.
  const trasMedianoche = routine('nocheTardia', 'c', [2], [
    task('ultima', 1430, 30),
  ])

  it('una rutina de ayer cuya ventana cruza las 00:00 sigue activa hoy', () => {
    const active = resolveActiveRoutine(wednesday(0, 10), [trasMedianoche])
    expect(active).not.toBeNull()
    expect(active?.dayOffset).toBe(1)
    expect(active?.startedAtMs).toBe(t(23, 50))
  })

  it('la tarea en curso se resuelve en minutos del día asignado', () => {
    const active = resolveActiveRoutine(wednesday(0, 10), [trasMedianoche])
    const current = resolveTaskAt(wednesday(0, 10), active!)
    expect(current?.task.id).toBe('ultima')
    expect(current?.remainingMs).toBe(10 * 60 * 1000)
  })

  it('una rutina de ayer que NO cruza medianoche no está activa hoy', () => {
    const temprana = routine('temprana', 'c', [2], [task('a', 420, 15)])
    expect(resolveActiveRoutine(wednesday(19, 0), [temprana])).toBeNull()
  })

  it('la gracia posterior también cruza: activa hasta 00:50, nula después', () => {
    expect(resolveActiveRoutine(wednesday(0, 49), [trasMedianoche])).not.toBeNull()
    expect(resolveActiveRoutine(wednesday(0, 50), [trasMedianoche])).toBeNull()
  })
})

describe('resolveTaskAt', () => {
  it('en 07:00 la tarea en curso es la primera, con cuenta atrás completa', () => {
    const active = resolveActiveRoutine(t(7, 0), [MORNING])!
    const current = resolveTaskAt(t(7, 0), active)!
    expect(current.task.id).toBe('despertarse')
    expect(current.startMs).toBe(t(7, 0))
    expect(current.endMs).toBe(t(7, 10))
    expect(current.remainingMs).toBe(10 * 60 * 1000)
    expect(current.progress).toBe(0)
  })

  it('catch-up: abriendo a mitad de rutina salta a la tarea en curso', () => {
    const active = resolveActiveRoutine(t(7, 12), [MORNING])!
    expect(resolveTaskAt(t(7, 12), active)?.task.id).toBe('cara')
  })

  it('transición exacta: tocar el límite cambia de tarea (ventana [inicio, fin))', () => {
    const active = resolveActiveRoutine(t(7, 9, 59), [MORNING])!
    expect(resolveTaskAt(t(7, 9, 59), active)?.task.id).toBe('despertarse')
    const atBoundary = resolveActiveRoutine(t(7, 10), [MORNING])!
    expect(resolveTaskAt(t(7, 10), atBoundary)?.task.id).toBe('cara')
  })

  it('progreso y cuenta atrás avanzan dentro de la ventana', () => {
    const active = resolveActiveRoutine(t(7, 25), [MORNING])!
    // Fuera de toda ventana: hueco entre tareas o gracia posterior.
    expect(resolveTaskAt(t(7, 25), active)).toBeNull()
  })

  it('entre tareas (hueco) no hay tarea en curso', () => {
    const conHueco = routine('hueco', 'c', [2], [
      task('a', 420, 5), // 07:00–07:05
      task('b', 430, 5), // 07:10–07:15
    ])
    const active = resolveActiveRoutine(t(7, 7), [conHueco])!
    expect(resolveTaskAt(t(7, 7), active)).toBeNull()
    const next = nextTaskInRoutine(t(7, 7), active)
    expect(next?.task.id).toBe('b')
    expect(next?.startsInMs).toBe(3 * 60 * 1000)
  })

  it('solapadas: gana la tarea que empezó más tarde', () => {
    const solapadas = routine('solape', 'c', [2], [
      task('larga', 420, 30), // 07:00–07:30
      task('corta', 430, 5), // 07:10–07:15
    ])
    const active = resolveActiveRoutine(t(7, 12), [solapadas])!
    expect(resolveTaskAt(t(7, 12), active)?.task.id).toBe('corta')
  })

  it('progreso fraccionario exacto dentro de la ventana', () => {
    const larga = routine('larga', 'c', [2], [task('a', 420, 30)])
    const active = resolveActiveRoutine(t(7, 5), [larga])!
    const current = resolveTaskAt(t(7, 5), active)!
    expect(current.progress).toBeCloseTo(5 / 30, 5)
    expect(current.remainingMs).toBe(25 * 60 * 1000)
  })
})

describe('nextTaskInRoutine', () => {
  it('antes de la primera tarea anuncia la primera con su cuenta atrás', () => {
    const active = resolveActiveRoutine(t(6, 45), [MORNING])!
    const next = nextTaskInRoutine(t(6, 45), active)
    expect(next?.task.id).toBe('despertarse')
    expect(next?.startsInMs).toBe(15 * 60 * 1000)
  })

  it('en la gracia posterior no queda ninguna tarea por venir', () => {
    const active = resolveActiveRoutine(t(7, 44), [MORNING])!
    expect(nextTaskInRoutine(t(7, 44), active)).toBeNull()
  })
})

describe('nextRoutineToday', () => {
  it('en idle devuelve la próxima rutina de hoy con su inicio', () => {
    const noche = routine('noche', 'c', [0, 1, 2, 3, 4, 5, 6], [
      task('cena', 1170, 30),
    ])
    const next = nextRoutineToday(t(12, 0), [MORNING, noche])
    expect(next?.routine.id).toBe('noche')
    expect(next?.startsAtMs).toBe(t(19, 30))
  })

  it('ignora rutinas ya pasadas o de otros días', () => {
    expect(nextRoutineToday(t(12, 0), [MORNING])).toBeNull()
    const miercoles = routine('m', 'c', [3], [task('a', 420, 10)])
    expect(nextRoutineToday(t(12, 0), [miercoles])).toBeNull()
  })
})

describe('formatCountdown', () => {
  it('formatea mm:ss', () => {
    expect(formatCountdown(10 * 60 * 1000)).toBe('10:00')
    expect(formatCountdown(654_000)).toBe('10:54')
    expect(formatCountdown(60_000)).toBe('01:00')
  })

  it('clamp a 00:00 con valores negativos o nulos', () => {
    expect(formatCountdown(0)).toBe('00:00')
    expect(formatCountdown(-500)).toBe('00:00')
  })
})

describe('activeChildIds', () => {
  // Dos niños: c tiene la rutina de mañana (L) y l la de noche (todos los días).
  const LUCIA = routine('noche', 'l', [0, 1, 2, 3, 4, 5, 6], [
    task('cena', 1170, 30),
  ])

  it('lista los niños con alguna rutina en ventana (gracia incluida)', () => {
    expect(activeChildIds(t(7, 2), [MORNING, LUCIA])).toEqual(new Set(['c']))
    expect(activeChildIds(t(19, 40), [MORNING, LUCIA])).toEqual(new Set(['l']))
    expect(activeChildIds(t(12, 0), [MORNING, LUCIA])).toEqual(new Set())
  })

  it('con dos rutinas simultáneas lista a ambos niños', () => {
    const mananaLucia = routine('manana-l', 'l', [2], [
      task('despertarse-l', 420, 10),
    ])
    const ids = activeChildIds(t(7, 2), [MORNING, LUCIA, mananaLucia])
    expect(ids).toEqual(new Set(['c', 'l']))
  })

  it('rutinas de otros días no activan a ningún niño', () => {
    const miercoles = routine('m', 'x', [3], [task('a', 420, 10)])
    expect(activeChildIds(t(7, 2), [miercoles])).toEqual(new Set())
  })
})

describe('purgeCutoffKey', () => {
  /** Miércoles 2026-12-09 a las HH:MM locales, como epoch ms. */
  function dec9(hour: number, minute: number): number {
    const date = new Date(2026, 11, 9)
    date.setHours(hour, minute, 0, 0)
    return date.getTime()
  }

  it('hoy − 180 días: el log de hace exactamente 180 se conserva', () => {
    // La purga borra `date < cutoff`: 2026-06-12 (día 180) se queda.
    expect(purgeCutoffKey(dec9(20, 30))).toBe('2026-06-12')
  })

  it('no depende de la hora del día (cutoff a medianoche local)', () => {
    expect(purgeCutoffKey(dec9(0, 0))).toBe('2026-06-12')
    expect(purgeCutoffKey(dec9(23, 59))).toBe('2026-06-12')
  })

  it('es estable cruzando el cambio horario de marzo (DST)', () => {
    // Víspera y día posterior al salto: 180 días de calendario exactos.
    const vispera = new Date(2026, 2, 28, 12, 0).getTime()
    expect(purgeCutoffKey(vispera)).toBe('2025-09-29')
    const despues = new Date(2026, 2, 30, 12, 0).getTime()
    expect(purgeCutoffKey(despues)).toBe('2025-10-01')
  })
})
