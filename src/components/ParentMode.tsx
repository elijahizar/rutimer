import { useEffect, useMemo, useState } from 'react'
import { TASK_LIBRARY } from '../data/tasks'
import { TEMPLATES } from '../data/templates'
import { findRoutineConflicts } from '../lib/routines'
import { es } from '../i18n/es'
import { useAppStore } from '../stores/app'
import Avatar from './Avatar'
import RoutineCard from './RoutineCard'
import TaskIcon from './TaskIcon'

interface VolumeRowProps {
  label: string
  value: number
  disabled: boolean
  onChange: (value: number) => void
}

function VolumeRow({ label, value, disabled, onChange }: VolumeRowProps) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-sm font-bold text-ink/70">
        {label}
        <span className="tabular-nums text-ink/50">{Math.round(value * 100)}%</span>
      </span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
        className="mt-2 w-full cursor-pointer accent-grape disabled:cursor-not-allowed disabled:opacity-40"
      />
    </label>
  )
}

function toggleDay(days: number[], day: number): number[] {
  return days.includes(day)
    ? days.filter((d) => d !== day)
    : [...days, day].sort((a, b) => a - b)
}

export default function ParentMode() {
  const settings = useAppStore((state) => state.settings)
  const children = useAppStore((state) => state.children)
  const routines = useAppStore((state) => state.routines)
  const status = useAppStore((state) => state.status)
  const savedAt = useAppStore((state) => state.savedAt)
  const setVolume = useAppStore((state) => state.setVolume)
  const applyTemplate = useAppStore((state) => state.applyTemplate)
  const setRoutineDays = useAppStore((state) => state.setRoutineDays)
  const setTaskStart = useAppStore((state) => state.setTaskStart)
  const addRoutineTask = useAppStore((state) => state.addRoutineTask)
  const removeRoutineTask = useAppStore((state) => state.removeRoutineTask)
  const renameRoutineTask = useAppStore((state) => state.renameRoutineTask)
  const reorderRoutineTasks = useAppStore((state) => state.reorderRoutineTasks)
  const deleteRoutine = useAppStore((state) => state.deleteRoutine)
  const [showSaved, setShowSaved] = useState(false)

  const conflicts = useMemo(() => findRoutineConflicts(routines), [routines])

  useEffect(() => {
    if (savedAt === null) return
    setShowSaved(true)
    const timer = setTimeout(() => setShowSaved(false), 2000)
    return () => clearTimeout(timer)
  }, [savedAt])

  const ready = status === 'ready' && settings !== null
  const child =
    children.find((profile) => profile.id === settings?.lastChildId) ??
    children[0]

  return (
    <section className="rounded-card bg-white p-6 shadow-cartoon sm:p-8">
      <h2 className="text-3xl font-black text-grape">{es.parentTitle}</h2>
      <p className="mt-2 max-w-prose font-semibold text-ink/70">
        {es.parentIntro}
      </p>

      {child && (
        <div className="mt-6 flex items-center gap-4 rounded-blob bg-cream p-4">
          <Avatar avatarId={child.avatarId} className="size-16 shrink-0" />
          <div>
            <h3 className="text-lg font-extrabold">{es.parentProfileTitle}</h3>
            <p className="text-xl font-black text-grape">{child.name}</p>
            <p className="mt-1 text-xs font-semibold text-ink/55">
              {es.parentProfileHint}
            </p>
          </div>
        </div>
      )}

      <div className="mt-2 min-h-6" aria-live="polite">
        {status === 'error' && (
          <p className="text-sm font-bold text-coral">{es.loadError}</p>
        )}
        {showSaved && (
          <p className="animate-pop text-sm font-bold text-mint">{es.saved}</p>
        )}
      </div>

      <div className="mt-4 rounded-blob bg-cream p-5">
        <h3 className="text-lg font-extrabold">{es.routinesTitle}</h3>
        <p className="mt-1 text-xs font-semibold text-ink/55">{es.routinesHint}</p>

        {children.map((profile) => {
          const profileRoutines = routines.filter(
            (routine) => routine.childId === profile.id,
          )
          const availableTemplates = TEMPLATES.filter(
            (template) =>
              !profileRoutines.some(
                (routine) => routine.templateId === template.id,
              ),
          )

          return (
            <div
              key={profile.id}
              className="mt-4 rounded-blob bg-white p-4 shadow-cartoon"
            >
              <div className="flex items-center gap-3">
                <Avatar
                  avatarId={profile.avatarId}
                  className="size-10 shrink-0"
                  decorative
                />
                <h4 className="text-lg font-black text-grape">{profile.name}</h4>
              </div>

              {profileRoutines.length === 0 ? (
                <div className="mt-4 rounded-blob border-2 border-dashed border-grape/30 bg-cream p-4">
                  <p className="font-extrabold">{es.templateCtaTitle}</p>
                  <p className="mt-1 text-sm font-semibold text-ink/60">
                    {es.templateCtaIntro}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {availableTemplates.map((template) => (
                      <button
                        key={template.id}
                        type="button"
                        className="rounded-pill bg-grape px-6 py-3 text-lg font-extrabold text-white shadow-cartoon transition-transform hover:bg-grape-deep active:scale-[0.98]"
                        onClick={() => void applyTemplate(template.id, profile.id)}
                      >
                        {es.templateNames[template.id]}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {profileRoutines.map((routine) => (
                    <RoutineCard
                      key={routine.id}
                      routine={routine}
                      conflicts={conflicts.get(routine.id) ?? []}
                      onToggleDay={(day) =>
                        void setRoutineDays(routine.id, toggleDay(routine.days, day))
                      }
                      onTaskTimeChange={(taskId, minutes) =>
                        void setTaskStart(routine.id, taskId, minutes)
                      }
                      onTaskRename={(taskId, name) =>
                        void renameRoutineTask(routine.id, taskId, name)
                      }
                      onTaskRemove={(taskId) =>
                        void removeRoutineTask(routine.id, taskId)
                      }
                      onTaskReorder={(orderedTaskIds) =>
                        void reorderRoutineTasks(routine.id, orderedTaskIds)
                      }
                      onTaskAdd={(task) => void addRoutineTask(routine.id, task)}
                      onDelete={() => void deleteRoutine(routine.id)}
                    />
                  ))}
                  {availableTemplates.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-ink/50">
                        {es.addTemplateTitle}
                      </span>
                      {availableTemplates.map((template) => (
                        <button
                          key={template.id}
                          type="button"
                          className="rounded-pill bg-cream px-4 py-2 text-sm font-extrabold text-grape transition-transform hover:bg-grape/10 active:scale-[0.98]"
                          onClick={() => void applyTemplate(template.id, profile.id)}
                        >
                          {es.templateNames[template.id]}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )
        })}

        <details className="mt-4 rounded-blob bg-white p-4 shadow-cartoon">
          <summary className="cursor-pointer font-extrabold">
            {es.libraryTitle}
          </summary>
          <p className="mt-1 text-xs font-semibold text-ink/55">
            {es.libraryHint}
          </p>
          <ul
            className="mt-3 grid gap-2 sm:grid-cols-2"
            aria-label={es.libraryTitle}
          >
            {TASK_LIBRARY.map((task) => (
              <li
                key={task.id}
                className="flex items-center gap-2.5 rounded-blob bg-cream p-2"
              >
                <TaskIcon
                  iconId={task.iconId}
                  className="size-6 shrink-0 text-grape"
                />
                <span className="min-w-0 flex-1 truncate text-sm font-bold">
                  {es.taskNames[task.id]}
                </span>
                <span className="text-xs font-semibold tabular-nums text-ink/50">
                  {es.taskDuration(task.suggestedMinutes)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      </div>

      <div className="mt-6 rounded-blob bg-cream p-5">
        <h3 className="text-lg font-extrabold">{es.audioCardTitle}</h3>

        <div className="mt-4 grid gap-5">
          <VolumeRow
            label={es.volumeSfxLabel}
            value={settings?.volumes.sfx ?? 0.8}
            disabled={!ready}
            onChange={(value) => void setVolume('sfx', value)}
          />
          <VolumeRow
            label={es.volumeVoiceLabel}
            value={settings?.volumes.voice ?? 0.9}
            disabled={!ready}
            onChange={(value) => void setVolume('voice', value)}
          />
        </div>
      </div>
    </section>
  )
}
