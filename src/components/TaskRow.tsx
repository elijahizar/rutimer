import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, Ref } from 'react'
import { es } from '../i18n/es'
import type { RoutineTask } from '../types'
import TaskIcon from './TaskIcon'
import TimePicker from './TimePicker'

interface TaskRowProps {
  task: RoutineTask
  /** La ventana de esta tarea se cruza con la de otra tarea de la rutina. */
  overlapping: boolean
  /** Esta fila es la que se está arrastrando ahora mismo. */
  dragging: boolean
  /** Ref de la `<li>`: el drag mide su altura para los intercambios. */
  ref?: Ref<HTMLLIElement>
  onHandlePointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onTimeChange: (minutes: number) => void
  onRename: (name: string) => void
  onRemove: () => void
}

/**
 * Fila de tarea del editor (Modo Padre): hora editable, renombrado al toque
 * del nombre, botón de quitar y asa de arrastre para reordenar.
 * Presentacional: los handlers los inyecta `RoutineCard`.
 */
export default function TaskRow({
  task,
  overlapping,
  dragging,
  ref,
  onHandlePointerDown,
  onTimeChange,
  onRename,
  onRemove,
}: TaskRowProps) {
  const [editingName, setEditingName] = useState(false)
  const [draftName, setDraftName] = useState(task.name)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (editingName) inputRef.current?.select()
  }, [editingName])

  // Si la rutina cambia por fuera (p. ej. tras recargar), el borrador sigue
  // al nombre guardado mientras no se esté editando.
  useEffect(() => {
    if (!editingName) setDraftName(task.name)
  }, [task.name, editingName])

  const commitName = () => {
    const trimmed = draftName.trim()
    setEditingName(false)
    if (trimmed && trimmed !== task.name) onRename(trimmed)
    else setDraftName(task.name)
  }

  return (
    <li
      ref={ref}
      className={`flex min-w-0 flex-wrap items-center gap-2 rounded-blob bg-white p-2.5 ${
        overlapping ? 'bg-coral/10 ring-2 ring-coral/40' : ''
      } ${dragging ? 'opacity-70 ring-2 ring-grape' : ''}`}
    >
      {/* En pantallas estrechas el grupo de la hora (ancho fijo) baja a una
          segunda línea en vez de desbordar la tarjeta. */}
      <span className="flex min-w-0 flex-1 basis-40 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          aria-label={es.dragHandle(task.name)}
          onPointerDown={onHandlePointerDown}
          className="shrink-0 cursor-grab touch-none rounded-pill p-1 text-ink/60 transition-colors hover:bg-cream hover:text-grape active:cursor-grabbing"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
            <circle cx="9" cy="6" r="1.6" />
            <circle cx="15" cy="6" r="1.6" />
            <circle cx="9" cy="12" r="1.6" />
            <circle cx="15" cy="12" r="1.6" />
            <circle cx="9" cy="18" r="1.6" />
            <circle cx="15" cy="18" r="1.6" />
          </svg>
        </button>

        <TaskIcon iconId={task.iconId} className="size-6 shrink-0 text-grape sm:size-7" />

        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          {editingName ? (
            <input
              ref={inputRef}
              value={draftName}
              aria-label={es.addTaskNameLabel}
              onChange={(event) => setDraftName(event.currentTarget.value)}
              onBlur={commitName}
              onKeyDown={(event) => {
                if (event.key === 'Enter') commitName()
                if (event.key === 'Escape') {
                  setDraftName(task.name)
                  setEditingName(false)
                }
              }}
              className="w-full rounded-pill bg-cream px-3 py-1 font-bold text-ink outline-2 outline-grape"
            />
          ) : (
            <button
              type="button"
              aria-label={es.renameTask(task.name)}
              onClick={() => setEditingName(true)}
              className="w-full break-words text-left font-bold leading-tight"
            >
              {task.name}
            </button>
          )}
          {overlapping && (
            <span className="w-fit rounded-pill bg-coral/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-coral-deep">
              {es.taskOverlaps}
            </span>
          )}
        </span>

        <button
          type="button"
          aria-label={es.removeTask(task.name)}
          onClick={onRemove}
          className="shrink-0 rounded-pill p-1.5 text-ink/60 transition-colors hover:bg-coral/10 hover:text-coral-deep"
        >
          <svg
            viewBox="0 0 24 24"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </span>

      <span className="ml-auto shrink-0">
        <TimePicker
          minutes={task.startMinutes}
          label={es.timePickerLabel(task.name)}
          onChange={onTimeChange}
        />
      </span>
    </li>
  )
}
