/**
 * Semana estelar, racha y meta (PRD US-4/US-8, issue #9): PURA, sin DOM ni
 * store. Todo se DERIVA de los `DayLog` persistidos — no hay contadores
 * almacenados que reiniciar: la semana es una ventana de calendario
 * (lunes 00:00 local) y el contador se "reinicia" solo (ADR-0007).
 *
 * Reglas de racha: un día cuenta si tiene log (rutina observada); es un
 * éxito con ≥ 80 % (ceil) de tareas a tiempo sobre las EVALUABLES; las
 * tareas `skipped` (decisión del padre) y las `missed untracked` (catch-up,
 * la app no estaba abierta) no cuentan ni a favor ni en contra.
 */
import { starsEarned } from './completion'
import { dateKey } from './engine'
import type { DayLog, DayLogEntry } from '../types'

/** Lunes 00:00 local de la semana que contiene `now` (los domingos caen en la semana anterior). */
export function weekStartMs(now: number): number {
  const date = new Date(now)
  date.setHours(0, 0, 0, 0)
  const daysSinceMonday = (date.getDay() + 6) % 7
  date.setDate(date.getDate() - daysSinceMonday)
  return date.getTime()
}

/** Clave de la semana: 'YYYY-MM-DD' del lunes (marcador de celebración). */
export function weekKey(now: number): string {
  return dateKey(weekStartMs(now), 0)
}

/**
 * Estrellas de la semana (lunes → hoy). El log de HOY entra por `liveLog`
 * (más fresco que la copia de Dexie); si no encaja, se usa el almacenado.
 */
export function weeklyStars(
  now: number,
  storedLogs: ReadonlyArray<DayLog>,
  liveLog: DayLog | null,
): number {
  const monday = weekKey(now)
  const today = dateKey(now, 0)
  const useLive = liveLog !== null && liveLog.date === today

  let total = 0
  for (const log of storedLogs) {
    if (log.date < monday || log.date > today) continue
    if (useLive && log.date === today) continue
    total += starsEarned(log.entries)
  }
  if (useLive) total += starsEarned(liveLog!.entries)

  return total
}

export interface DayEvaluation {
  onTime: number
  /** Tareas que cuentan: ni `skipped` ni `missed untracked`. */
  evaluable: number
  /** ≥ 80 % (ceil) de las evaluables a tiempo. */
  success: boolean
  /** Sin tareas evaluables: el día no cuenta ni rompe. */
  neutral: boolean
}

/**
 * Éxito del día: `on_time ≥ ceil(0.8 × evaluables)`. `late` cuenta como
 * fallo; `skipped` y `missed untracked` se excluyen del denominador.
 */
export function evaluateDay(entries: ReadonlyArray<DayLogEntry>): DayEvaluation {
  let onTime = 0
  let evaluable = 0

  for (const entry of entries) {
    if (entry.status === 'skipped') continue
    if (entry.status === 'missed' && entry.untracked) continue
    evaluable += 1
    if (entry.status === 'on_time') onTime += 1
  }

  const required = Math.ceil(0.8 * evaluable)
  return {
    onTime,
    evaluable,
    success: evaluable > 0 && onTime >= required,
    neutral: evaluable === 0,
  }
}

export interface StreakInfo {
  /** Días de éxito consecutivos hasta hoy (los días sin log no rompen). */
  current: number
  /** Mejor racha histórica sobre los logs retenidos. */
  best: number
}

const STREAK_LOOKBACK_DAYS = 400

export function streakInfo(now: number, logs: ReadonlyArray<DayLog>): StreakInfo {
  const byDate = new Map(logs.map((log) => [log.date, log]))

  // Mejor racha: recorrido ascendente; los días neutros se saltan.
  let best = 0
  let run = 0
  for (const date of [...byDate.keys()].sort()) {
    const evaluation = evaluateDay(byDate.get(date)!.entries)
    if (evaluation.neutral) continue
    if (evaluation.success) {
      run += 1
      best = Math.max(best, run)
    } else {
      run = 0
    }
  }

  // Racha actual: hacia atrás desde hoy; un fallo la corta.
  let current = 0
  const cursor = new Date(now)
  cursor.setHours(0, 0, 0, 0)
  for (let i = 0; i < STREAK_LOOKBACK_DAYS; i += 1) {
    const log = byDate.get(dateKey(cursor.getTime(), 0))
    cursor.setDate(cursor.getDate() - 1)
    if (!log) continue
    const evaluation = evaluateDay(log.entries)
    if (evaluation.neutral) continue
    if (evaluation.success) current += 1
    else break
  }

  return { current, best }
}

export interface WeekDay {
  date: string
  /** 0 = lunes … 6 = domingo. */
  dayIndex: number
  isToday: boolean
  isFuture: boolean
  log: DayLog | null
}

/** Los 7 días de la semana (lunes→domingo) con su log, si existe. */
export function weekDays(now: number, logs: ReadonlyArray<DayLog>): WeekDay[] {
  const monday = new Date(weekStartMs(now))
  const today = dateKey(now, 0)
  const byDate = new Map(logs.map((log) => [log.date, log]))

  const days: WeekDay[] = []
  for (let i = 0; i < 7; i += 1) {
    const day = new Date(monday)
    day.setDate(monday.getDate() + i)
    const date = dateKey(day.getTime(), 0)
    days.push({
      date,
      dayIndex: i,
      isToday: date === today,
      isFuture: date > today,
      log: byDate.get(date) ?? null,
    })
  }
  return days
}
