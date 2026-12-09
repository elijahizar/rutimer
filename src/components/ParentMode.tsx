import { useEffect, useMemo, useState } from 'react'
import { TASK_LIBRARY } from '../data/tasks'
import { TEMPLATES } from '../data/templates'
import { speak } from '../lib/audio'
import { findRoutineConflicts } from '../lib/routines'
import { pickDefaultVoice, type VoiceLike } from '../lib/voices'
import { useSpanishVoices } from '../hooks/useVoices'
import { isWakeLockSupported } from '../hooks/useWakeLock'
import { es } from '../i18n/es'
import { useAppStore } from '../stores/app'
import AddChildForm from './AddChildForm'
import Avatar from './Avatar'
import GoalEditor from './GoalEditor'
import WeeklySummary from './WeeklySummary'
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
        <span className="tabular-nums text-ink/70">{Math.round(value * 100)}%</span>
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

interface VoiceRowProps {
  voices: VoiceLike[]
  selected: string
  disabled: boolean
  onSelect: (voiceURI: string) => void
  onTest: () => void
}

/** Selector de voz `es-*` con «Probar»; sin voces, aviso de degradación (PRD §3). */
function VoiceRow({ voices, selected, disabled, onSelect, onTest }: VoiceRowProps) {
  if (voices.length === 0) {
    return (
      <div>
        <span className="text-sm font-bold text-ink/70">
          {es.voiceSelectorLabel}
        </span>
        <p className="mt-1 text-sm font-bold text-coral-deep">{es.voiceNone}</p>
        <p className="mt-1 text-xs font-semibold text-ink/70">
          {es.voiceNoneHint}
        </p>
      </div>
    )
  }

  return (
    <label className="block">
      <span className="text-sm font-bold text-ink/70">
        {es.voiceSelectorLabel}
      </span>
      <div className="mt-2 flex gap-2">
        <select
          id="voice-select"
          value={selected}
          disabled={disabled}
          onChange={(event) => onSelect(event.currentTarget.value)}
          className="min-w-0 flex-1 cursor-pointer rounded-pill border-2 border-grape/20 bg-white px-4 py-2 font-bold text-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          {voices.map((voice) => (
            <option key={voice.voiceURI} value={voice.voiceURI}>
              {`${voice.name} (${voice.lang})`}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={disabled}
          onClick={onTest}
          className="rounded-pill bg-grape px-4 py-2 font-extrabold text-white shadow-cartoon transition-transform hover:bg-grape-deep active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {es.voiceTest}
        </button>
      </div>
    </label>
  )
}

interface WarningsRowProps {
  values: number[]
  disabled: boolean
  onChange: (values: number[]) => void
}

/** Pre-avisos configurables (por defecto 5 y 1 min; 0 = apagado). */
function WarningsRow({ values, disabled, onChange }: WarningsRowProps) {
  const step = (index: number, delta: number) =>
    onChange(
      values.map((minutes, i) =>
        i === index
          ? Math.max(0, Math.min(30, minutes + delta))
          : minutes,
      ),
    )

  return (
    <div>
      <span className="text-sm font-bold text-ink/70">{es.warningsTitle}</span>
      <div className="mt-2 grid grid-cols-1 gap-2">
        {values.map((minutes, index) => (
          <div
            key={index}
            className="flex items-center gap-2 rounded-blob bg-white p-2 shadow-cartoon"
          >
            <div className="min-w-0 flex-1 pl-2">
              <span className="block text-sm font-extrabold text-grape">
                {es.warningSlotLabel(index + 1)}
              </span>
              <span
                className={`block text-sm font-bold tabular-nums ${
                  minutes === 0 ? 'text-ink/70' : 'text-ink/70'
                }`}
              >
                {minutes === 0 ? es.warningOff : es.warningMinutesLabel(minutes)}
              </span>
            </div>
            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                aria-label={es.warningLess}
                disabled={disabled}
                onClick={() => step(index, -1)}
                className="size-9 rounded-pill bg-cream text-lg font-black text-grape transition-transform hover:bg-grape/10 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {es.timeLessGlyph}
              </button>
              <button
                type="button"
                aria-label={es.warningMore}
                disabled={disabled}
                onClick={() => step(index, 1)}
                className="size-9 rounded-pill bg-cream text-lg font-black text-grape transition-transform hover:bg-grape/10 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {es.timeMoreGlyph}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function ParentMode() {
  const settings = useAppStore((state) => state.settings)
  const children = useAppStore((state) => state.children)
  const routines = useAppStore((state) => state.routines)
  const status = useAppStore((state) => state.status)
  const savedAt = useAppStore((state) => state.savedAt)
  const setVolume = useAppStore((state) => state.setVolume)
  const setVoiceId = useAppStore((state) => state.setVoiceId)
  const setWarnings = useAppStore((state) => state.setWarnings)
  const applyTemplate = useAppStore((state) => state.applyTemplate)
  const setRoutineDays = useAppStore((state) => state.setRoutineDays)
  const toggleRoutineToday = useAppStore((state) => state.toggleRoutineToday)
  const setTaskStart = useAppStore((state) => state.setTaskStart)
  const addRoutineTask = useAppStore((state) => state.addRoutineTask)
  const removeRoutineTask = useAppStore((state) => state.removeRoutineTask)
  const renameRoutineTask = useAppStore((state) => state.renameRoutineTask)
  const reorderRoutineTasks = useAppStore((state) => state.reorderRoutineTasks)
  const deleteRoutine = useAppStore((state) => state.deleteRoutine)
  const [showSaved, setShowSaved] = useState(false)

  const conflicts = useMemo(() => findRoutineConflicts(routines), [routines])
  const voices = useSpanishVoices()

  // Voz activa: la elegida o la primera es-* local del dispositivo (PRD §3).
  const selectedVoiceURI =
    settings?.ttsVoiceId ?? pickDefaultVoice(voices)?.voiceURI ?? ''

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
    <section className="rounded-card bg-white p-4 shadow-cartoon sm:p-8">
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
            <p className="mt-1 text-xs font-semibold text-ink/70">
              {es.parentProfileHint}
            </p>
          </div>
        </div>
      )}

      <div className="mt-2 min-h-6" aria-live="polite">
        {status === 'error' && (
          <p className="text-sm font-bold text-coral-deep">{es.loadError}</p>
        )}
        {showSaved && (
          <p className="animate-pop text-sm font-bold text-mint-deep">{es.saved}</p>
        )}
      </div>

      <div className="mt-4 rounded-blob bg-cream p-3 sm:p-5">
        <h3 className="text-lg font-extrabold">{es.routinesTitle}</h3>
        <p className="mt-1 text-xs font-semibold text-ink/70">{es.routinesHint}</p>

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
              className="mt-4 rounded-blob bg-white p-3 shadow-cartoon sm:p-4"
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
                  <p className="mt-1 text-sm font-semibold text-ink/70">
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
                      onToggleToday={() => void toggleRoutineToday(routine.id)}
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
                      <span className="text-xs font-bold text-ink/70">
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

              <GoalEditor child={profile} />
              <WeeklySummary child={profile} />
            </div>
          )
        })}

        <AddChildForm />

        <details className="mt-4 rounded-blob bg-white p-4 shadow-cartoon">
          <summary className="cursor-pointer font-extrabold">
            {es.libraryTitle}
          </summary>
          <p className="mt-1 text-xs font-semibold text-ink/70">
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
                <span className="text-xs font-semibold tabular-nums text-ink/70">
                  {es.taskDuration(task.suggestedMinutes)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      </div>

      <div className="mt-6 rounded-blob bg-cream p-3 sm:p-5">
        <h3 className="text-lg font-extrabold">{es.audioCardTitle}</h3>

        <div className="mt-4 grid grid-cols-1 gap-5">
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
          <VoiceRow
            voices={voices}
            selected={selectedVoiceURI}
            disabled={!ready}
            onSelect={(voiceURI) => void setVoiceId(voiceURI)}
            onTest={() =>
              void speak(es.voiceSample, selectedVoiceURI, settings?.volumes.voice ?? 0.9)
            }
          />
          <WarningsRow
            values={settings?.warningsMin ?? [5, 1]}
            disabled={!ready}
            onChange={(values) => void setWarnings(values)}
          />
        </div>

        {!isWakeLockSupported() && (
          <p className="mt-4 rounded-pill bg-coral/10 px-4 py-2 text-sm font-bold text-coral-deep">
            {es.wakeLockUnsupported}
          </p>
        )}
      </div>
    </section>
  )
}
