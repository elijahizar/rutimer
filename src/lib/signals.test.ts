import { describe, expect, it } from 'vitest'
import type { TaskWindow } from './engine'
import {
  detectSignals,
  signalToCues,
  warningKey,
  type Signal,
} from './signals'
import type { RoutineTask } from '../types'

const DAY = '2026-12-08'
const WARNINGS = [5, 1]

function task(id: string, useTTS = true): RoutineTask {
  return { id, name: `Tarea ${id}`, iconId: 'sun', startMinutes: 420, durationMinutes: 20, useTTS }
}

/** Ventana con `remainingMs` exacto (ms que quedan del fin). */
function windowAt(task: RoutineTask, remainingMs: number): TaskWindow {
  const endMs = 1_000_000
  return {
    task,
    startMs: endMs - 20 * 60_000,
    endMs,
    remainingMs,
    progress: 0,
  }
}

function kinds(signals: Signal[]): string[] {
  return signals.map((signal) => signal.kind)
}

describe('detectSignals — transiciones de tarea', () => {
  it('transición viva A → B dispara el inicio de B, no el fin de A', () => {
    const a = windowAt(task('a'), 0)
    const b = windowAt(task('b'), 20 * 60_000)
    const result = detectSignals(a, b, WARNINGS, DAY, new Set())

    expect(kinds(result.signals)).toEqual(['task_start'])
    expect(result.signals[0]).toMatchObject({ kind: 'task_start', task: b.task })
  })

  it('primer arranque en mitad de ventana (catch-up) anuncia la tarea en curso', () => {
    const b = windowAt(task('b'), 8 * 60_000)
    const result = detectSignals(null, b, WARNINGS, DAY, new Set())

    expect(kinds(result.signals)).toEqual(['task_start'])
  })

  it('fin de ventana sin tarea siguiente (hueco o cierre) dispara task_end', () => {
    const a = windowAt(task('a'), 1_000)
    const result = detectSignals(a, null, WARNINGS, DAY, new Set())

    expect(kinds(result.signals)).toEqual(['task_end'])
    expect(result.signals[0].task.id).toBe('a')
  })

  it('mismo tick sin cambios no dispara nada', () => {
    const same = windowAt(task('a'), 10 * 60_000)
    const result = detectSignals(same, windowAt(task('a'), 9 * 60_000), WARNINGS, DAY, new Set())

    expect(result.signals).toEqual([])
  })

  it('de idle a idle no dispara nada', () => {
    expect(detectSignals(null, null, WARNINGS, DAY, new Set()).signals).toEqual([])
  })
})

describe('detectSignals — pre-avisos', () => {
  it('cruce del umbral dispara el aviso y lo marca disparado', () => {
    const a = windowAt(task('a'), 5 * 60_000 + 500)
    const crossed = windowAt(task('a'), 5 * 60_000)
    const result = detectSignals(a, crossed, WARNINGS, DAY, new Set())

    expect(kinds(result.signals)).toEqual(['warning'])
    expect(result.signals[0]).toMatchObject({ kind: 'warning', minutesLeft: 5, speak: true })
    expect(result.fired).toEqual([warningKey(DAY, 'a', 5)])
  })

  it('un aviso ya disparado no vuelve a sonar en ticks posteriores', () => {
    const fired = new Set([warningKey(DAY, 'a', 5)])
    const result = detectSignals(
      windowAt(task('a'), 4 * 60_000),
      windowAt(task('a'), 3 * 60_000),
      WARNINGS,
      DAY,
      fired,
    )

    expect(result.signals).toEqual([])
  })

  it('cada umbral dispara una vez: 5 y luego 1', () => {
    const fired = new Set([warningKey(DAY, 'a', 5)])
    const result = detectSignals(
      windowAt(task('a'), 60_500),
      windowAt(task('a'), 60_000),
      WARNINGS,
      DAY,
      fired,
    )

    expect(kinds(result.signals)).toEqual(['warning'])
    expect(result.signals[0]).toMatchObject({ minutesLeft: 1, speak: false })
  })

  it('umbral ya vencido al abrir en mitad de ventana se silencia (catch-up)', () => {
    // Abren con 4 min restantes: el aviso de 5 ya pasó, el de 1 sigue vivo.
    const result = detectSignals(null, windowAt(task('a'), 4 * 60_000), WARNINGS, DAY, new Set())

    expect(kinds(result.signals)).toEqual(['task_start'])
    expect(result.fired).toEqual([warningKey(DAY, 'a', 5)])
  })

  it('umbral exacto en la línea base (tarea de 5 min, aviso de 5) se suprime', () => {
    const result = detectSignals(null, windowAt(task('a'), 5 * 60_000), WARNINGS, DAY, new Set())

    expect(result.fired).toContain(warningKey(DAY, 'a', 5))
    expect(kinds(result.signals)).toEqual(['task_start'])
  })

  it('solo el umbral mayor lleva voz', () => {
    const fired = new Set([warningKey(DAY, 'a', 5)])
    const result = detectSignals(
      windowAt(task('a'), 60_000),
      windowAt(task('a'), 60_000 - 500),
      WARNINGS,
      DAY,
      fired,
    )

    expect(result.signals[0]).toMatchObject({ minutesLeft: 1, speak: false })
  })

  it('avisos de un día no bloquean los del día siguiente', () => {
    const fired = new Set([warningKey('2026-12-08', 'a', 5)])
    const result = detectSignals(
      windowAt(task('a'), 5 * 60_000),
      windowAt(task('a'), 5 * 60_000 - 500),
      WARNINGS,
      '2026-12-09',
      fired,
    )

    expect(kinds(result.signals)).toEqual(['warning'])
  })

  it('umbrales inválidos (0 o negativos) se ignoran', () => {
    const result = detectSignals(
      windowAt(task('a'), 60_000),
      windowAt(task('a'), 30_000),
      [0, -3],
      DAY,
      new Set(),
    )

    expect(result.signals).toEqual([])
  })
})

describe('signalToCues — cola secuencial jingle → voz', () => {
  it('inicio de tarea: jingle primero y voz con el nombre después', () => {
    const cues = signalToCues({ kind: 'task_start', task: task('dientes') })

    expect(cues).toEqual([
      { type: 'jingle', jingle: 'task-start' },
      { type: 'tts', text: '¡Hora de Tarea dientes!' },
    ])
  })

  it('useTTS desactivado degrada a jingle solo', () => {
    const cues = signalToCues({ kind: 'task_start', task: task('dientes', false) })

    expect(cues).toEqual([{ type: 'jingle', jingle: 'task-start' }])
  })

  it('pre-aviso con voz: jingle corto y frase de minutos', () => {
    const cues = signalToCues({
      kind: 'warning',
      task: task('dientes'),
      minutesLeft: 5,
      speak: true,
    })

    expect(cues).toEqual([
      { type: 'jingle', jingle: 'pre-warning' },
      { type: 'tts', text: 'Quedan 5 minutos para terminar' },
    ])
  })

  it('pre-aviso sin voz (umbral menor): solo jingle', () => {
    const cues = signalToCues({
      kind: 'warning',
      task: task('dientes'),
      minutesLeft: 1,
      speak: false,
    })

    expect(cues).toEqual([{ type: 'jingle', jingle: 'pre-warning' }])
  })

  it('fin de ventana: sonido de cambio sin voz', () => {
    expect(signalToCues({ kind: 'task_end', task: task('dientes') })).toEqual([
      { type: 'jingle', jingle: 'task-change' },
    ])
  })
})
