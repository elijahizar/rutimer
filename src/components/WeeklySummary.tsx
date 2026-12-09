import { useEffect, useMemo } from 'react'
import { es } from '../i18n/es'
import { dateKey, minutesSinceMidnight } from '../lib/engine'
import { formatMinutes } from './TimePicker'
import { streakInfo, weekDays, weeklyStars } from '../lib/week'
import { useAppStore } from '../stores/app'
import type { Child, DayLogEntry } from '../types'
import TaskIcon from './TaskIcon'

interface WeeklySummaryProps {
  child: Child
}

interface TaskDef {
  name: string
  iconId: string
  startMinutes: number
}

interface GridRow {
  taskId: string
  label: string
  iconId?: string
  firstDay: number
  startMinutes: number
  cells: Array<DayLogEntry | null>
}

/** Orden de columnas: lunes → domingo (índices de `Date.getDay()`). */
const WEEK_DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]

function markClasses(entry: DayLogEntry): string {
  if (entry.status === 'missed' && entry.untracked) {
    return 'bg-ink/5 text-ink/70'
  }
  switch (entry.status) {
    case 'on_time':
      return 'bg-mint/20 text-mint-deep'
    case 'late':
      return 'bg-sun/30 text-ink'
    case 'missed':
      return 'bg-coral/15 text-coral-deep'
    case 'skipped':
      return 'bg-ink/5 text-ink/70'
  }
}

function cellAria(entry: DayLogEntry): string {
  const label = es.logStatusLabels[entry.status]
  return entry.status === 'missed' && entry.untracked
    ? `${label} (${es.untrackedLabel})`
    : label
}

/**
 * Revisión del padre (PRD US-4/US-8, issue #9): estrellas de la semana,
 * racha actual y mejor, registro de hoy (con «sin seguimiento») y grid
 * día × tarea. Todo derivado de los `DayLog` persistidos (ADR-0007).
 */
export default function WeeklySummary({ child }: WeeklySummaryProps) {
  const routines = useAppStore((state) => state.routines)
  const logsByChild = useAppStore((state) => state.logsByChild)
  const dayLog = useAppStore((state) => state.dayLog)
  const loadChildLogs = useAppStore((state) => state.loadChildLogs)

  useEffect(() => {
    void loadChildLogs(child.id)
  }, [child.id, loadChildLogs])

  const storedLogs = logsByChild[child.id] ?? []

  const taskById = useMemo(() => {
    const map = new Map<string, TaskDef>()
    for (const routine of routines) {
      for (const task of routine.tasks) {
        map.set(task.id, {
          name: task.name,
          iconId: task.iconId,
          startMinutes: task.startMinutes,
        })
      }
    }
    return map
  }, [routines])

  const now = Date.now()
  const liveLog =
    dayLog && dayLog.childId === child.id && dayLog.date === dateKey(now, 0)
      ? dayLog
      : null

  const stars = weeklyStars(now, storedLogs, liveLog)
  const streak = streakInfo(now, storedLogs)
  const days = weekDays(now, storedLogs)

  // Registro de hoy: log vivo si existe (más fresco), si no el almacenado.
  const todayLog = liveLog ?? (days.find((day) => day.isToday)?.log ?? null)
  const todayEntries = useMemo(
    () =>
      [...(todayLog?.entries ?? [])].sort((a, b) => {
        const startA = taskById.get(a.taskId)?.startMinutes ?? 9999
        const startB = taskById.get(b.taskId)?.startMinutes ?? 9999
        return startA - startB
      }),
    [todayLog, taskById],
  )

  const rows = useMemo(() => {
    const byTaskId = new Map<string, GridRow>()
    const ordered: GridRow[] = []

    days.forEach((day, dayIndex) => {
      for (const entry of day.log?.entries ?? []) {
        let row = byTaskId.get(entry.taskId)
        if (!row) {
          const def = taskById.get(entry.taskId)
          row = {
            taskId: entry.taskId,
            label: def?.name ?? es.weekUnknownTask,
            iconId: def?.iconId,
            firstDay: dayIndex,
            startMinutes: def?.startMinutes ?? 9999,
            cells: Array.from({ length: 7 }, () => null),
          }
          byTaskId.set(entry.taskId, row)
          ordered.push(row)
        }
        row.cells[dayIndex] = entry
      }
    })

    return ordered.sort(
      (a, b) =>
        a.firstDay - b.firstDay ||
        a.startMinutes - b.startMinutes ||
        a.label.localeCompare(b.label),
    )
  }, [days, taskById])

  const hasAnything = rows.length > 0 || todayEntries.length > 0

  return (
    <div className="mt-4 rounded-blob bg-cream p-4">
      <p className="font-extrabold text-grape">{es.weekTitle}</p>

      <div className="mt-2 flex flex-wrap gap-2">
        <span className="rounded-pill bg-star/25 px-3 py-1.5 text-sm font-extrabold text-ink">
          {es.weekStarsChip(stars)}
        </span>
        <span className="rounded-pill bg-mint/20 px-3 py-1.5 text-sm font-extrabold text-mint-deep">
          {es.weekStreakChip(streak.current)}
        </span>
        <span className="rounded-pill bg-sky/20 px-3 py-1.5 text-sm font-extrabold text-sky-deep">
          {es.weekBestChip(streak.best)}
        </span>
      </div>

      {!hasAnything && (
        <p className="mt-3 text-sm font-semibold text-ink/70">{es.weekEmpty}</p>
      )}

      {todayEntries.length > 0 && (
        <div className="mt-3 rounded-blob bg-white p-3 shadow-cartoon">
          <p className="text-sm font-extrabold text-ink/70">
            {es.dayLogTitle}
          </p>
          <ul className="mt-2 grid gap-1.5">
            {todayEntries.map((entry) => (
              <li
                key={entry.taskId}
                className="flex flex-wrap items-center gap-2 rounded-blob bg-cream px-2 py-1.5"
              >
                <span
                  aria-label={cellAria(entry)}
                  className={`grid size-7 shrink-0 place-items-center rounded-pill text-sm font-black ${markClasses(entry)}`}
                >
                  {es.logGlyphs[entry.status]}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-ink">
                  {taskById.get(entry.taskId)?.name ?? es.weekUnknownTask}
                </span>
                {entry.status === 'missed' && entry.untracked && (
                  <span className="rounded-pill bg-ink/10 px-2 py-0.5 text-[0.65rem] font-extrabold text-ink/70">
                    {es.untrackedLabel}
                  </span>
                )}
                <span className="text-xs font-semibold text-ink/70">
                  {es.logStatusLabels[entry.status]}
                  {entry.markedAt !== undefined &&
                    ` · ${es.logMarkedAt(
                      formatMinutes(minutesSinceMidnight(entry.markedAt)),
                    )}`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {rows.length > 0 && (
        <div className="mt-3 overflow-x-auto rounded-blob bg-white p-3 shadow-cartoon">
          <table className="w-full border-collapse text-center" aria-label={es.weekGridLabel}>
            <thead>
              <tr>
                <th scope="row" className="sr-only">
                  {es.weekGridLabel}
                </th>
                {days.map((day) => {
                  const weekday = WEEK_DAY_ORDER[
                    day.dayIndex
                  ] as keyof typeof es.dayLetters
                  return (
                    <th
                      key={day.date}
                      scope="col"
                      aria-label={es.dayNames[weekday]}
                      className={`p-1 text-xs font-extrabold ${
                        day.isToday ? 'text-grape' : 'text-ink/70'
                      }`}
                    >
                      {es.dayLetters[weekday]}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.taskId}>
                  <th scope="row" className="flex items-center gap-1.5 p-1 text-left">
                    {row.iconId && (
                      <TaskIcon
                        iconId={row.iconId}
                        className="size-4 shrink-0 text-grape"
                      />
                    )}
                    <span className="max-w-32 truncate text-xs font-bold text-ink/70">
                      {row.label}
                    </span>
                  </th>
                  {row.cells.map((entry, index) => (
                    <td key={index} className="p-0.5">
                      {entry ? (
                        <span
                          aria-label={cellAria(entry)}
                          title={cellAria(entry)}
                          className={`mx-auto grid size-7 place-items-center rounded-pill text-sm font-black ${markClasses(entry)}`}
                        >
                          {es.logGlyphs[entry.status]}
                        </span>
                      ) : (
                        <span
                          aria-hidden="true"
                          className="mx-auto grid size-7 place-items-center text-sm text-ink/10"
                        >
                          –
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
