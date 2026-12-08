import { useEffect, useState } from 'react'
import { useExecutionEngine } from '../hooks/useExecutionEngine'
import { useSignals } from '../hooks/useSignals'
import { es } from '../i18n/es'
import { formatCountdown, minutesSinceMidnight } from '../lib/engine'
import { useAppStore } from '../stores/app'
import { DEFAULT_SETTINGS, type RoutineTask } from '../types'
import Avatar from './Avatar'
import TaskIcon from './TaskIcon'
import { formatMinutes } from './TimePicker'

interface CountdownRingProps {
  remainingMs: number
  /** Longitud total de la ventana: la fracción restante dibuja el anillo. */
  totalMs: number
  label: string
  /** Pre-aviso: pulso visible aunque el dispositivo esté silenciado (US-5). */
  flashing?: boolean
}

/** Cuenta atrás circular mm:ss a 1 Hz (el `now` del motor redibuja cada tick). */
function CountdownRing({ remainingMs, totalMs, label, flashing }: CountdownRingProps) {
  const radius = 88
  const circumference = 2 * Math.PI * radius
  const fraction =
    totalMs > 0 ? Math.min(1, Math.max(0, remainingMs / totalMs)) : 0

  return (
    <div
      className={`relative mx-auto size-52${flashing ? ' animate-flash' : ''}`}
      role="timer"
      aria-label={label}
    >
      <svg viewBox="0 0 200 200" aria-hidden="true" className="size-full">
        <circle
          cx="100"
          cy="100"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="14"
          className="text-grape/10"
        />
        <circle
          cx="100"
          cy="100"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          transform="rotate(-90 100 100)"
          className="text-mint"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-4xl font-black tabular-nums text-grape">
        {formatCountdown(remainingMs)}
      </span>
    </div>
  )
}

function TaskHeadline({ task }: { task: RoutineTask }) {
  return (
    <>
      <TaskIcon
        iconId={task.iconId}
        className="mx-auto mt-4 w-[40vw] text-grape"
      />
      <h3 className="mt-2 text-3xl font-black text-ink">{task.name}</h3>
    </>
  )
}

export default function ChildMode() {
  const settings = useAppStore((state) => state.settings)
  const children = useAppStore((state) => state.children)
  const child =
    children.find((profile) => profile.id === settings?.lastChildId) ??
    children[0]
  const engine = useExecutionEngine(child?.id)
  const pulse = useSignals(engine, {
    volumes: settings?.volumes ?? DEFAULT_SETTINGS.volumes,
    ttsVoiceId: settings?.ttsVoiceId,
    warningsMin: settings?.warningsMin ?? DEFAULT_SETTINGS.warningsMin,
  })

  // Relance visual del pre-aviso: el anillo pulsa unos instantes aunque el
  // audio no pueda sonar (volumen 0, OS silenciado o TTS bloqueado).
  const [flashing, setFlashing] = useState(false)
  useEffect(() => {
    if (pulse.kind !== 'warning') return
    setFlashing(true)
    const timer = setTimeout(() => setFlashing(false), 2000)
    return () => clearTimeout(timer)
  }, [pulse.seq, pulse.kind])

  if (!child) {
    return (
      <section className="rounded-card bg-white p-6 text-center shadow-cartoon sm:p-10">
        <h2 className="text-3xl font-black text-grape">{es.childTitle}</h2>
      </section>
    )
  }

  const { active, currentTask, nextTask, nextRoutineToday } = engine

  return (
    <section className="rounded-card bg-white p-6 text-center shadow-cartoon sm:p-8">
      <div className="flex items-center justify-center gap-3">
        <Avatar avatarId={child.avatarId} className="size-16 animate-float" />
        <h2 className="text-3xl font-black text-grape">
          {es.childHello(child.name)}
        </h2>
      </div>

      {currentTask ? (
        // `key` por tarea: cada transición relanza la animación de entrada.
        <div key={currentTask.task.id} className="mt-2 animate-enter">
          <TaskHeadline task={currentTask.task} />
          <p
            className="mt-1 text-xl font-bold tabular-nums text-ink/70"
            aria-label={es.childTaskTime(currentTask.task.name)}
          >
            {es.childTaskTimeRange(
              formatMinutes(minutesSinceMidnight(currentTask.startMs)),
              formatMinutes(minutesSinceMidnight(currentTask.endMs)),
            )}
          </p>
          <div className="mt-4">
            <CountdownRing
              remainingMs={currentTask.remainingMs}
              totalMs={currentTask.endMs - currentTask.startMs}
              label={es.childCountdownLabel}
              flashing={flashing}
            />
          </div>
          <div
            role="progressbar"
            aria-label={es.childProgressLabel(currentTask.task.name)}
            className="mt-4 h-4 overflow-hidden rounded-pill bg-grape/10"
          >
            <div
              className="h-full rounded-pill bg-mint"
              style={{
                width: `${Math.round(currentTask.progress * 100)}%`,
              }}
            />
          </div>
        </div>
      ) : active && nextTask ? (
        <div className="mt-2">
          <p className="mt-4 font-extrabold text-mint">{es.childUpNext}</p>
          <TaskHeadline task={nextTask.task} />
          <p className="mt-2 inline-block rounded-pill bg-sun/30 px-4 py-2 font-extrabold tabular-nums text-ink">
            {es.childStartsIn(formatCountdown(nextTask.startsInMs))}
          </p>
        </div>
      ) : active ? (
        // Gracia posterior: la rutina de hoy ya no tiene tareas por venir.
        <p className="mt-6 inline-block rounded-pill bg-mint/20 px-4 py-2 font-extrabold text-mint">
          {es.childRoutineDone}
        </p>
      ) : (
        <p className="mt-6 inline-block rounded-pill bg-grape/10 px-4 py-2 font-extrabold text-grape">
          {nextRoutineToday
            ? es.childNextRoutine(
                formatMinutes(minutesSinceMidnight(nextRoutineToday.startsAtMs)),
              )
            : es.childNoRoutineNow}
        </p>
      )}
    </section>
  )
}
