import { useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { dateKey } from '../lib/engine'
import { findOverlappingTaskIds, suggestTaskStart } from '../lib/routines'
import { es } from '../i18n/es'
import type { NewRoutineTask } from '../stores/app'
import type { Routine, RoutineTask } from '../types'
import AddTaskForm from './AddTaskForm'
import DayChips from './DayChips'
import TaskIcon from './TaskIcon'
import TaskRow from './TaskRow'

interface RoutineCardProps {
  routine: Routine
  /** Otras rutinas del mismo niño que se cruzan en horario (listado). */
  conflicts: Routine[]
  onToggleDay: (day: number) => void
  /** Alterna «Desactivar hoy» (enfermedad/feriado, PRD US-3). */
  onToggleToday: () => void
  onTaskTimeChange: (taskId: string, minutes: number) => void
  onTaskRename: (taskId: string, name: string) => void
  onTaskRemove: (taskId: string) => void
  onTaskReorder: (orderedTaskIds: string[]) => void
  onTaskAdd: (task: NewRoutineTask) => void
  onDelete: () => void
}

/**
 * Rutina de un niño en Modo Padre: días, tareas con hora editable en pasos
 * de 5 min, reordenado por arrastre, avisos de solapamiento y creación de
 * tareas. Persistencia inmediata vía el store, sin botón guardar.
 *
 * El orden de la lista lo define el padre (arrastre), no la hora: la hora es
 * un dato más de cada tarea (horas fijas, PRD §4).
 */
export default function RoutineCard({
  routine,
  conflicts,
  onToggleDay,
  onToggleToday,
  onTaskTimeChange,
  onTaskRename,
  onTaskRemove,
  onTaskReorder,
  onTaskAdd,
  onDelete,
}: RoutineCardProps) {
  const [showAddTask, setShowAddTask] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const disabledToday = routine.disabledDates.includes(dateKey(Date.now(), 0))

  // Arrastre: el estado mutable vive en un ref; React solo re-renderiza con
  // `dragId` y el orden de previsualización.
  const dragState = useRef<{ id: string; startY: number; order: string[] } | null>(
    null,
  )
  const rowRefs = useRef(new Map<string, HTMLLIElement | null>())
  const [dragId, setDragId] = useState<string | null>(null)
  const [previewOrder, setPreviewOrder] = useState<string[] | null>(null)

  const taskById = useMemo(
    () => new Map(routine.tasks.map((task) => [task.id, task])),
    [routine.tasks],
  )
  const displayOrder = previewOrder ?? routine.tasks.map((task) => task.id)
  const displayTasks = displayOrder
    .map((id) => taskById.get(id))
    .filter((task): task is RoutineTask => task !== undefined)

  const overlappingIds = useMemo(
    () => findOverlappingTaskIds(routine.tasks),
    [routine.tasks],
  )

  const startDrag = (id: string) => (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    // Sin scroll ni selección de texto mientras se arrastra (táctil incluido).
    event.preventDefault()
    dragState.current = {
      id,
      startY: event.clientY,
      order: routine.tasks.map((task) => task.id),
    }
    setDragId(id)
    setPreviewOrder(dragState.current.order)
  }

  useEffect(() => {
    if (dragId === null) return
    const state = dragState.current
    if (!state) return

    const onMove = (event: PointerEvent) => {
      const row = rowRefs.current.get(state.id)
      if (!row) return
      const height = row.offsetHeight
      let delta = event.clientY - state.startY
      // Intercambio incremental: al pasar de media altura de fila, la tarea
      // cambia de puesto y el ancla se recoloca para el siguiente cruce.
      for (;;) {
        const index = state.order.indexOf(state.id)
        if (delta > height / 2 && index < state.order.length - 1) {
          state.order[index] = state.order[index + 1]
          state.order[index + 1] = state.id
          state.startY += height
          delta -= height
          setPreviewOrder([...state.order])
        } else if (delta < -height / 2 && index > 0) {
          state.order[index] = state.order[index - 1]
          state.order[index - 1] = state.id
          state.startY -= height
          delta += height
          setPreviewOrder([...state.order])
        } else {
          break
        }
      }
    }

    const finish = () => {
      const finalOrder = state.order
      dragState.current = null
      setDragId(null)
      setPreviewOrder(null)
      const originalOrder = routine.tasks.map((task) => task.id)
      if (finalOrder.some((id, index) => originalOrder[index] !== id)) {
        onTaskReorder(finalOrder)
      }
    }

    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', finish)
    document.addEventListener('pointercancel', finish)
    return () => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', finish)
      document.removeEventListener('pointercancel', finish)
    }
  }, [dragId, routine.tasks, onTaskReorder])

  const conflictBadge =
    conflicts.length > 0 ? (
      <span className="rounded-pill bg-coral/15 px-3 py-1 text-xs font-black text-coral-deep">
        {es.routineConflicts(conflicts.map((other) => other.name).join(', '))}
      </span>
    ) : null

  return (
    <article className="mt-4 rounded-blob bg-cream p-3 sm:p-4">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <TaskIcon iconId={routine.iconId} className="size-8 shrink-0 text-grape" />
        <h5 className="text-lg font-black text-grape">{routine.name}</h5>
        {conflictBadge}
        <span
          className={`ml-auto rounded-pill px-3 py-1 text-xs font-black ${
            disabledToday ? 'bg-coral/15 text-coral-deep' : 'bg-mint/20 text-mint-deep'
          }`}
        >
          {disabledToday ? es.routineDisabledToday : es.routineActive}
        </span>
      </header>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="text-xs font-bold text-ink/70 underline transition-colors hover:text-coral-deep"
        >
          {es.deleteRoutine}
        </button>
        <button
          type="button"
          onClick={onToggleToday}
          className="text-xs font-bold text-ink/70 underline transition-colors hover:text-grape"
        >
          {disabledToday ? es.routineEnableToday : es.routineDisableToday}
        </button>
      </div>
      {confirmDelete && (
        <div
          role="alert"
          className="mt-2 flex flex-wrap items-center gap-2 rounded-blob bg-coral/10 p-3"
        >
          <p className="min-w-40 flex-1 text-sm font-bold text-coral-deep">
            {es.deleteRoutineConfirm}
          </p>
          <button
            type="button"
            onClick={() => setConfirmDelete(false)}
            className="rounded-pill bg-white px-4 py-2 text-sm font-extrabold text-ink/70"
          >
            {es.deleteRoutineCancel}
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="rounded-pill bg-coral-deep px-4 py-2 text-sm font-extrabold text-white shadow-cartoon"
          >
            {es.deleteRoutineConfirmYes}
          </button>
        </div>
      )}

      <div className="mt-3">
        <DayChips days={routine.days} onToggle={onToggleDay} />
      </div>

      <ul className="mt-4 grid gap-2" aria-label={es.routineTasksLabel}>
        {displayTasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            overlapping={overlappingIds.has(task.id)}
            dragging={task.id === dragId}
            onHandlePointerDown={startDrag(task.id)}
            onTimeChange={(minutes) => onTaskTimeChange(task.id, minutes)}
            onRename={(name) => onTaskRename(task.id, name)}
            onRemove={() => onTaskRemove(task.id)}
            ref={(element) => {
              rowRefs.current.set(task.id, element)
            }}
          />
        ))}
      </ul>

      {showAddTask ? (
        <AddTaskForm
          defaultStartMinutes={suggestTaskStart(routine.tasks)}
          onCancel={() => setShowAddTask(false)}
          onSubmit={(task) => {
            setShowAddTask(false)
            onTaskAdd(task)
          }}
        />
      ) : (
        <button
          type="button"
          onClick={() => setShowAddTask(true)}
          className="mt-3 w-full rounded-pill border-2 border-dashed border-grape/40 py-2.5 font-extrabold text-grape transition-colors hover:bg-grape/5"
        >
          {es.addTask}
        </button>
      )}
    </article>
  )
}
