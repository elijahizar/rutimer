import { describe, expect, it } from 'vitest'
import type { ActiveRoutine } from './engine'
import { inferMissed, markableTaskAt, starsEarned } from './completion'
import type { DayLogEntry, RoutineTask } from '../types'

/**
 * Martes 2026-12-08. Ventanas: A 07:00–07:10, B 07:10–07:15 (contigua),
 * C 07:25–07:45 (hueco 07:15–07:25). Aceptación: A hasta 07:15 (fin de B),
 * B hasta 07:45 (fin de C), C solo hasta 07:45 (última, sin siguiente).
 */
const MIDNIGHT = new Date(2026, 11, 8).getTime()

function at(minute: number, second = 0): number {
  return MIDNIGHT + minute * 60_000 + second * 1000
}

function task(id: string, start: number, duration: number): RoutineTask {
  return {
    id,
    name: `Tarea ${id}`,
    iconId: 'sun',
    startMinutes: start,
    durationMinutes: duration,
    useTTS: true,
  }
}

function routineOf(tasks: RoutineTask[]): ActiveRoutine {
  return {
    routine: {
      id: 'r1',
      childId: 'c1',
      name: 'Rutina',
      iconId: 'sun',
      days: [2],
      disabledDates: [],
      tasks,
    },
    dayOffset: 0,
    span: { start: 420, end: 465 },
    startedAtMs: at(420),
  }
}

const TASKS = [
  task('a', 420, 10),
  task('b', 430, 5),
  task('c', 445, 20),
]

describe('markableTaskAt — ventana de aceptación', () => {
  it('dentro de su propia ventana marca a tiempo', () => {
    const markable = markableTaskAt(at(422), routineOf(TASKS), new Set())
    expect(markable).toMatchObject({ task: { id: 'a' }, status: 'on_time' })
  })

  it('tarea ya marcada no vuelve a aceptar «Hecho»', () => {
    const markable = markableTaskAt(at(422), routineOf(TASKS), new Set(['a']))
    expect(markable).toBeNull()
  })

  it('con dos candidatas gana la más reciente (la que el niño está viendo)', () => {
    // 07:12: A (aceptación hasta 07:15) y B (en curso) sin marcar → B.
    const markable = markableTaskAt(at(432), routineOf(TASKS), new Set())
    expect(markable).toMatchObject({ task: { id: 'b' }, status: 'on_time' })
  })

  it('la tarea anterior acepta «Hecho» (tarde) hasta el fin de la siguiente', () => {
    // 07:12 con B ya marcada: A sigue dentro de su aceptación → tarde.
    const markable = markableTaskAt(at(432), routineOf(TASKS), new Set(['b']))
    expect(markable).toMatchObject({ task: { id: 'a' }, status: 'late' })
  })

  it('marcada la actual, la anterior vencida ya no acepta', () => {
    // 07:16: aceptación de A (07:15) ya vencida; C empieza a 07:25.
    const markable = markableTaskAt(at(436), routineOf(TASKS), new Set(['b']))
    expect(markable).toBeNull()
  })

  it('en el hueco entre tareas la anterior se marca tarde', () => {
    // 07:20: sin tarea en curso; B acepta hasta 07:45.
    const markable = markableTaskAt(at(440), routineOf(TASKS), new Set(['a']))
    expect(markable).toMatchObject({ task: { id: 'b' }, status: 'late' })
  })

  it('la última tarea solo acepta en su propia ventana', () => {
    const routine = routineOf(TASKS)
    expect(markableTaskAt(at(450), routine, new Set(['a', 'b']))).toMatchObject({
      task: { id: 'c' },
      status: 'on_time',
    })
    // Vencida su propia ventana no hay siguiente que la prorrogue.
    expect(markableTaskAt(at(466), routine, new Set(['a', 'b']))).toBeNull()
  })

  it('antes del inicio de la rutina nada acepta «Hecho»', () => {
    expect(markableTaskAt(at(410), routineOf(TASKS), new Set())).toBeNull()
  })

  it('ventanas solapadas: gana la que empezó después (como el motor)', () => {
    const overlapped = [task('a', 420, 10), task('d', 425, 20)]
    // 07:26: ambas cubren; D (inicio 07:05) es la más reciente.
    const markable = markableTaskAt(at(426), routineOf(overlapped), new Set())
    expect(markable).toMatchObject({ task: { id: 'd' }, status: 'on_time' })
    // Marcada D, A sigue aceptando hasta el fin de D (07:45).
    const late = markableTaskAt(at(440), routineOf(overlapped), new Set(['d']))
    expect(late).toMatchObject({ task: { id: 'a' }, status: 'late' })
  })
})

describe('inferMissed — vencidas sin marcar', () => {
  it('al vencer la aceptación aparece la entrada missed', () => {
    // 07:16: aceptación de A (07:15) venció; B y C aún viven.
    const missed = inferMissed(at(436), routineOf(TASKS), [], at(420))
    expect(missed).toEqual([
      { taskId: 'a', status: 'missed', untracked: false, starsAwarded: 0 },
    ])
  })

  it('una tarea marcada nunca se infiere como missed', () => {
    const entries: DayLogEntry[] = [
      { taskId: 'a', status: 'on_time', untracked: false, starsAwarded: 1 },
    ]
    expect(inferMissed(at(436), routineOf(TASKS), entries, at(420))).toEqual([])
  })

  it('idempotente: una entrada missed existente no se duplica', () => {
    const entries: DayLogEntry[] = [
      { taskId: 'a', status: 'missed', untracked: false, starsAwarded: 0 },
    ]
    expect(inferMissed(at(436), routineOf(TASKS), entries, at(420))).toEqual([])
  })

  it('untracked cuando venció antes de observar la rutina (catch-up)', () => {
    // La sesión abrió a las 07:16: la ventana de A ya había vencido.
    const missed = inferMissed(at(436), routineOf(TASKS), [], at(436))
    expect(missed[0]).toMatchObject({ taskId: 'a', untracked: true })
  })

  it('tracked cuando la app estaba abierta al vencer', () => {
    const missed = inferMissed(at(470), routineOf(TASKS), [], at(420))
    expect(missed).toHaveLength(3)
    expect(missed.every((entry) => entry.untracked === false)).toBe(true)
  })

  it('antes de vencer la aceptación no hay entradas missed', () => {
    expect(inferMissed(at(434), routineOf(TASKS), [], at(420))).toEqual([])
  })
})

describe('starsEarned', () => {
  it('suma las estrellas de todas las entradas', () => {
    const entries: DayLogEntry[] = [
      { taskId: 'a', status: 'on_time', markedAt: 1, untracked: false, starsAwarded: 1 },
      { taskId: 'b', status: 'late', markedAt: 2, untracked: false, starsAwarded: 0 },
      { taskId: 'c', status: 'missed', untracked: true, starsAwarded: 0 },
    ]
    expect(starsEarned(entries)).toBe(1)
    expect(starsEarned([])).toBe(0)
  })
})
