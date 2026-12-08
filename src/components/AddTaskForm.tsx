import { useState } from 'react'
import { TASK_LIBRARY, type TaskLibraryId } from '../data/tasks'
import { es } from '../i18n/es'
import type { NewRoutineTask } from '../stores/app'
import TaskIcon from './TaskIcon'
import TimePicker from './TimePicker'

interface AddTaskFormProps {
  /** Hora inicial del picker (fin de la última tarea de la rutina). */
  defaultStartMinutes: number
  onCancel: () => void
  onSubmit: (task: NewRoutineTask) => void
}

const FIRST_TASK_ID: TaskLibraryId = TASK_LIBRARY[0].id

/**
 * Creación de tareas: un solo flujo para biblioteca y personalizadas — se
 * elige un icono de la biblioteca, el nombre viene pre-relleno (editable)
 * y la duración se copia de la entrada elegida (snapshot, ADR-0003).
 */
export default function AddTaskForm({
  defaultStartMinutes,
  onCancel,
  onSubmit,
}: AddTaskFormProps) {
  const [libraryId, setLibraryId] = useState<TaskLibraryId>(FIRST_TASK_ID)
  const [name, setName] = useState(es.taskNames[FIRST_TASK_ID])
  const [startMinutes, setStartMinutes] = useState(defaultStartMinutes)

  const entry =
    TASK_LIBRARY.find((task) => task.id === libraryId) ?? TASK_LIBRARY[0]

  const selectIcon = (id: TaskLibraryId) => {
    // El nombre solo sigue al icono si el padre no lo ha personalizado.
    const untouched = !name.trim() || name === es.taskNames[libraryId]
    setLibraryId(id)
    if (untouched) setName(es.taskNames[id])
  }

  const submit = () => {
    const trimmed = name.trim()
    if (!trimmed) return
    onSubmit({
      name: trimmed,
      iconId: entry.iconId,
      startMinutes,
      durationMinutes: entry.suggestedMinutes,
    })
  }

  const trimmedName = name.trim()
  const iconButtons = 'size-12 rounded-blob transition-transform active:scale-95'

  return (
    <div className="mt-3 rounded-blob bg-white p-3 shadow-cartoon">
      <p className="text-sm font-black text-grape">{es.addTaskTitle}</p>

      <div
        role="group"
        aria-label={es.addTaskIconLabel}
        className="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-7"
      >
        {TASK_LIBRARY.map((task) => (
          <button
            key={task.id}
            type="button"
            aria-label={es.taskNames[task.id]}
            aria-pressed={task.id === libraryId}
            onClick={() => selectIcon(task.id)}
            className={`${iconButtons} flex items-center justify-center ${
              task.id === libraryId
                ? 'bg-grape text-white ring-2 ring-grape-deep'
                : 'bg-cream text-ink/70 hover:bg-grape/10'
            }`}
          >
            <TaskIcon iconId={task.iconId} className="size-7" />
          </button>
        ))}
      </div>

      <input
        value={name}
        aria-label={es.addTaskNameLabel}
        maxLength={40}
        onChange={(event) => setName(event.currentTarget.value)}
        className="mt-3 w-full rounded-pill bg-cream px-4 py-2 font-bold text-ink outline-2 outline-grape"
      />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <TimePicker
          minutes={startMinutes}
          label={es.addTaskTimeLabel}
          onChange={setStartMinutes}
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-pill bg-cream px-4 py-2 font-extrabold text-ink/60 hover:bg-grape/10"
          >
            {es.addTaskCancel}
          </button>
          <button
            type="button"
            disabled={!trimmedName}
            onClick={submit}
            className="rounded-pill bg-grape px-4 py-2 font-extrabold text-white shadow-cartoon transition-transform hover:bg-grape-deep active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {es.addTaskSubmit}
          </button>
        </div>
      </div>
    </div>
  )
}
