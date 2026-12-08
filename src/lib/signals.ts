/**
 * Detección PURA de señales del dashboard (PRD §3–4, US-5) a partir de la
 * tarea en curso de dos ticks consecutivos del motor. Sin DOM, ni store,
 * ni timers: el estado entre ticks (tarea previa, avisos disparados) lo
 * mantiene el hook con refs.
 *
 * Señales: inicio de tarea (transición viva o catch-up), pre-avisos a N
 * minutos del fin y fin de ventana sin tarea siguiente (hueco o cierre de
 * rutina). La reproducción secuencial (jingle → voz, nunca solapados)
 * vive en `src/lib/audio.ts` y consume las cues de aquí.
 */
import type { TaskWindow } from './engine'
import { es } from '../i18n/es'
import type { RoutineTask } from '../types'

/** Biblioteca de jingles bundled (`/public/audio`, ADR-0005). */
export type JingleId =
  | 'task-start'
  | 'pre-warning'
  | 'task-change'
  | 'celebration'
  | 'goal-reached'
  | 'bonus'

export interface TaskStartSignal {
  kind: 'task_start'
  task: RoutineTask
}

export interface WarningSignal {
  kind: 'warning'
  task: RoutineTask
  minutesLeft: number
  /** true → lleva voz TTS; solo el umbral mayor habla (menos empacho). */
  speak: boolean
}

export interface TaskEndSignal {
  kind: 'task_end'
  task: RoutineTask
}

export type Signal = TaskStartSignal | WarningSignal | TaskEndSignal

export type SignalKind = Signal['kind']

export interface DetectionResult {
  signals: Signal[]
  /**
   * Claves `${dayKey}:${taskId}:${minutes}` que el llamador debe marcar
   * como disparadas: cada pre-aviso suena UNA sola vez por tarea y día.
   */
  fired: string[]
}

export function warningKey(dayKey: string, taskId: string, minutes: number): string {
  return `${dayKey}:${taskId}:${minutes}`
}

/**
 * Señales del tick `prev → next`:
 *
 * - `prev ≠ null, next = null` → fin de ventana (la siguiente tarea, si
 *   empieza en el mismo instante, anuncia su propio inicio: sin doble señal).
 * - Tarea nueva (transición o primer arranque/catch-up) → `task_start`.
 * - Umbral `minutes × 60 s` cruzado → `warning`. Los umbrales ya vencidos
 *   al OBSERVAR por primera vez la tarea (app abierta con la ventana
 *   avanzada) se silencian: nunca se oye «quedan 5 min» si quedan 2.
 */
export function detectSignals(
  prev: TaskWindow | null,
  next: TaskWindow | null,
  warningsMin: readonly number[],
  dayKey: string,
  firedWarnings: ReadonlySet<string>,
): DetectionResult {
  const signals: Signal[] = []
  const fired: string[] = []
  if (next === null) {
    if (prev !== null) {
      signals.push({ kind: 'task_end', task: prev.task })
    }
    return { signals, fired }
  }

  const sameTask = prev !== null && prev.task.id === next.task.id
  if (!sameTask) {
    signals.push({ kind: 'task_start', task: next.task })
  }

  // En la primera observación de la tarea, el resto de ventana es la línea
  // base: todo umbral ≥ baseline ya pasó y se marca sin sonar.
  const baselineMs = sameTask ? Number.POSITIVE_INFINITY : next.remainingMs
  const speakMinutes = warningsMin.length > 0 ? Math.max(...warningsMin) : 0

  for (const minutes of warningsMin) {
    if (minutes <= 0) continue
    const key = warningKey(dayKey, next.task.id, minutes)
    if (firedWarnings.has(key) || fired.includes(key)) continue
    if (minutes * 60_000 >= baselineMs) {
      fired.push(key)
      continue
    }
    if (next.remainingMs <= minutes * 60_000) {
      fired.push(key)
      signals.push({
        kind: 'warning',
        task: next.task,
        minutesLeft: minutes,
        speak: minutes === speakMinutes,
      })
    }
  }

  return { signals, fired }
}

/** Paso de reproducción: jingle (Web Audio) o voz (speechSynthesis). */
export type Cue = { type: 'jingle'; jingle: JingleId } | { type: 'tts'; text: string }

/**
 * Cues de una señal, EN ORDEN: el jingle abre y la voz cierra. Nunca se
 * solapan porque la cola de `audio.ts` espera cada cue. `useTTS: false` en
 * la tarea degrada a jingle + animación (PRD §3).
 */
export function signalToCues(signal: Signal): Cue[] {
  switch (signal.kind) {
    case 'task_start': {
      const cues: Cue[] = [{ type: 'jingle', jingle: 'task-start' }]
      if (signal.task.useTTS) {
        cues.push({ type: 'tts', text: es.voiceTaskStart(signal.task.name) })
      }
      return cues
    }
    case 'warning': {
      const cues: Cue[] = [{ type: 'jingle', jingle: 'pre-warning' }]
      if (signal.speak && signal.task.useTTS) {
        cues.push({ type: 'tts', text: es.voiceMinutesLeft(signal.minutesLeft) })
      }
      return cues
    }
    case 'task_end':
      return [{ type: 'jingle', jingle: 'task-change' }]
  }
}
