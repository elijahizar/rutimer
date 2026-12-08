import { es } from '../i18n/es'
import type { Routine } from '../types'
import DayChips from './DayChips'
import TaskIcon from './TaskIcon'
import TimePicker from './TimePicker'

interface RoutineCardProps {
  routine: Routine
  onToggleDay: (day: number) => void
  onTaskTimeChange: (taskId: string, minutes: number) => void
}

/**
 * Rutina de un niño en Modo Padre: días (chips) y tareas con hora editable
 * en pasos de 5 min. Persistencia inmediata vía el store, sin botón guardar.
 */
export default function RoutineCard({
  routine,
  onToggleDay,
  onTaskTimeChange,
}: RoutineCardProps) {
  const tasks = [...routine.tasks].sort(
    (a, b) => a.startMinutes - b.startMinutes,
  )

  return (
    <article className="mt-4 rounded-blob bg-cream p-4">
      <header className="flex items-center gap-3">
        <TaskIcon iconId={routine.iconId} className="size-8 shrink-0 text-grape" />
        <h5 className="text-lg font-black text-grape">{routine.name}</h5>
        <span className="ml-auto rounded-pill bg-mint/20 px-3 py-1 text-xs font-black text-mint">
          {es.routineActive}
        </span>
      </header>

      <div className="mt-3">
        <DayChips days={routine.days} onToggle={onToggleDay} />
      </div>

      <ul className="mt-4 grid gap-2" aria-label={es.routineTasksLabel}>
        {tasks.map((task) => (
          <li
            key={task.id}
            className="flex items-center gap-3 rounded-blob bg-white p-2.5"
          >
            <TaskIcon iconId={task.iconId} className="size-7 shrink-0 text-grape" />
            <span className="min-w-0 flex-1 truncate font-bold">{task.name}</span>
            <TimePicker
              minutes={task.startMinutes}
              label={es.timePickerLabel(task.name)}
              onChange={(minutes) => onTaskTimeChange(task.id, minutes)}
            />
          </li>
        ))}
      </ul>
    </article>
  )
}
