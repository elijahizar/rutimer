import { describe, expect, it } from 'vitest'
import { getSuggestedMinutesByIcon } from '../data/tasks'
import type { Routine, RoutineTask } from '../types'
import {
  findOverlappingTaskIds,
  findRoutineConflicts,
  normalizeRoutine,
  routineSpan,
  suggestTaskStart,
  taskRange,
} from './routines'

function task(id: string, startMinutes: number, durationMinutes: number): RoutineTask {
  return { id, name: id, iconId: 'moon', startMinutes, durationMinutes, useTTS: true }
}

function routine(
  id: string,
  childId: string,
  days: number[],
  tasks: RoutineTask[],
): Routine {
  return {
    id,
    childId,
    name: id,
    iconId: 'moon',
    days,
    disabledDates: [],
    tasks,
  }
}

describe('taskRange', () => {
  it('extiende la hora de inicio con la duración', () => {
    expect(taskRange(task('a', 420, 10))).toEqual({ start: 420, end: 430 })
  })
})

describe('findOverlappingTaskIds', () => {
  it('tareas encadenadas que tocan el límite exacto no avisan', () => {
    const ids = findOverlappingTaskIds([
      task('a', 420, 10),
      task('b', 430, 10),
      task('c', 440, 5),
    ])
    expect(ids.size).toBe(0)
  })

  it('una tarea que cae dentro del rango de otra avisa a ambas', () => {
    const ids = findOverlappingTaskIds([
      task('a', 420, 10),
      task('b', 425, 5),
    ])
    expect(ids).toEqual(new Set(['a', 'b']))
  })

  it('dos tareas con la misma hora avisan', () => {
    const ids = findOverlappingTaskIds([
      task('a', 420, 10),
      task('b', 420, 5),
    ])
    expect(ids).toEqual(new Set(['a', 'b']))
  })

  it('una ventana contenida dentro de otra avisa', () => {
    const ids = findOverlappingTaskIds([
      task('a', 420, 30),
      task('b', 430, 5),
    ])
    expect(ids).toEqual(new Set(['a', 'b']))
  })

  it('compara contra todas las tareas, no solo la adyacente', () => {
    const ids = findOverlappingTaskIds([
      task('a', 420, 60),
      task('b', 430, 5),
      task('c', 432, 5),
    ])
    expect(ids).toEqual(new Set(['a', 'b', 'c']))
  })

  it('ventanas disjoint no avisan', () => {
    const ids = findOverlappingTaskIds([
      task('a', 420, 10),
      task('b', 500, 5),
    ])
    expect(ids.size).toBe(0)
  })

  it('rutina vacía o con una sola tarea nunca avisa', () => {
    expect(findOverlappingTaskIds([]).size).toBe(0)
    expect(findOverlappingTaskIds([task('a', 420, 10)]).size).toBe(0)
  })
})

describe('routineSpan', () => {
  it('devuelve null sin tareas', () => {
    expect(routineSpan(routine('r', 'c', [1], []))).toBeNull()
  })

  it('va de la primera tarea al fin de la última', () => {
    const span = routineSpan(
      routine('r', 'c', [1], [
        task('b', 430, 15),
        task('a', 420, 10),
        task('c', 500, 5),
      ]),
    )
    expect(span).toEqual({ start: 420, end: 505 })
  })
})

describe('findRoutineConflicts', () => {
  it('dos rutinas del mismo niño con día común y rangos cruzadas avisan mutuamente', () => {
    const a = routine('a', 'c', [1, 2], [task('t1', 420, 60)])
    const b = routine('b', 'c', [2, 3], [task('t2', 440, 10)])
    const conflicts = findRoutineConflicts([a, b])
    expect(conflicts.get('a')).toEqual([b])
    expect(conflicts.get('b')).toEqual([a])
  })

  it('sin día en común no hay conflicto aunque se crucen', () => {
    const a = routine('a', 'c', [1], [task('t1', 420, 60)])
    const b = routine('b', 'c', [2], [task('t2', 440, 10)])
    expect(findRoutineConflicts([a, b]).size).toBe(0)
  })

  it('niños distintos no generan conflicto', () => {
    const a = routine('a', 'c1', [1], [task('t1', 420, 60)])
    const b = routine('b', 'c2', [1], [task('t2', 440, 10)])
    expect(findRoutineConflicts([a, b]).size).toBe(0)
  })

  it('spans que se tocan exactamente no avisan', () => {
    const a = routine('a', 'c', [1], [task('t1', 420, 30)])
    const b = routine('b', 'c', [1], [task('t2', 450, 10)])
    expect(findRoutineConflicts([a, b]).size).toBe(0)
  })

  it('una rutina sin tareas no genera conflicto', () => {
    const a = routine('a', 'c', [1], [task('t1', 420, 60)])
    const b = routine('b', 'c', [1], [])
    expect(findRoutineConflicts([a, b]).size).toBe(0)
  })
})

describe('suggestTaskStart', () => {
  it('con la rutina vacía sugiere las 08:00', () => {
    expect(suggestTaskStart([])).toBe(480)
  })

  it('sugiere el fin de la última ventana', () => {
    expect(
      suggestTaskStart([task('a', 420, 10), task('b', 430, 15)]),
    ).toBe(445)
  })

  it('nunca pasa de las 23:59', () => {
    expect(suggestTaskStart([task('a', 1435, 30)])).toBe(1439)
  })
})

describe('normalizeRoutine', () => {
  /**
   * Tarea guardada antes de #4: sin snapshot de duración (ADR-0003), el
   * campo llega como `undefined` desde IndexedDB aunque el tipado diga
   * `number`. Provocaba `NaN:NaN` en el picker al crear tareas.
   */
  const legacyTask = (iconId: string): RoutineTask =>
    ({
      id: 'legacy',
      name: 'Vieja',
      iconId,
      startMinutes: 420,
      durationMinutes: undefined,
      useTTS: true,
    }) as unknown as RoutineTask

  it('repara la duración con la sugerida del icono de biblioteca', () => {
    const repaired = normalizeRoutine(
      routine('r', 'c', [1], [legacyTask('wake-up-sun')]),
    )
    expect(repaired.tasks[0].durationMinutes).toBe(10)
  })

  it('con icono desconocido cae a 5 minutos', () => {
    const repaired = normalizeRoutine(
      routine('r', 'c', [1], [legacyTask('dibujo-propio')]),
    )
    expect(repaired.tasks[0].durationMinutes).toBe(5)
  })

  it('una rutina sana devuelve el MISMO objeto (sin copias al arrancar)', () => {
    const sane = routine('r', 'c', [1], [task('a', 420, 10)])
    expect(normalizeRoutine(sane)).toBe(sane)
  })

  it('solo toca las tareas rotas; las sanas conservan su referencia', () => {
    const good = task('a', 420, 10)
    const repaired = normalizeRoutine(
      routine('r', 'c', [1], [legacyTask('breakfast-bowl'), good]),
    )
    expect(repaired.tasks[0].durationMinutes).toBe(20)
    expect(repaired.tasks[1]).toBe(good)
  })
})

describe('getSuggestedMinutesByIcon', () => {
  it('los iconos de biblioteca tienen duración sugerida', () => {
    expect(getSuggestedMinutesByIcon('wake-up-sun')).toBe(10)
  })

  it('iconos fuera de la biblioteca no tienen sugerencia', () => {
    expect(getSuggestedMinutesByIcon('dibujo-propio')).toBeUndefined()
  })
})
