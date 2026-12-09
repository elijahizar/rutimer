import { useEffect, useMemo, useState } from 'react'
import { useActiveChildIds, useExecutionEngine } from '../hooks/useExecutionEngine'
import { useSignals, type SignalsMode } from '../hooks/useSignals'
import { useWakeLock } from '../hooks/useWakeLock'
import { es } from '../i18n/es'
import { enqueueCues } from '../lib/audio'
import { inferMissed, markableTaskAt, starsEarned } from '../lib/completion'
import { formatCountdown, minutesSinceMidnight } from '../lib/engine'
import { weekKey, weeklyStars } from '../lib/week'
import { useAppStore } from '../stores/app'
import { DEFAULT_SETTINGS, type RoutineTask } from '../types'
import Avatar from './Avatar'
import ChildPicker from './ChildPicker'
import Confetti from './Confetti'
import QuickGate from './QuickGate'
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

/** Estrella del contador y de la micro-celebración (SVG propio, sin emoji). */
function StarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3l-6.1 3.3 1.4-6.8L2.2 9.1l6.9-.8z"
        fill="currentColor"
      />
    </svg>
  )
}

/** Acción de padre pendiente de superar el gate rápido de multiplicación. */
interface PendingGate {
  kind: 'pause' | 'skip'
  /** Tarea a saltar (solo en `skip`), capturada al abrir el gate. */
  taskId?: string
}

/** Píldora pequeña de acciones de padre (pausa/saltar/cambiar perfil). */
function ActionPill({
  onClick,
  children,
}: {
  onClick: () => void
  children: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-pill bg-grape/10 px-4 py-2 text-sm font-extrabold text-grape transition-colors hover:bg-grape/20 hover:text-grape-deep active:scale-[0.98]"
    >
      {children}
    </button>
  )
}

export default function ChildMode() {
  const settings = useAppStore((state) => state.settings)
  const children = useAppStore((state) => state.children)
  const dayLog = useAppStore((state) => state.dayLog)
  const activeRoutineSeenAt = useAppStore((state) => state.activeRoutineSeenAt)
  const markTask = useAppStore((state) => state.markTask)
  const applyMissedEntries = useAppStore((state) => state.applyMissedEntries)
  const selectChild = useAppStore((state) => state.selectChild)
  const skipTask = useAppStore((state) => state.skipTask)
  const pauseRoutine = useAppStore((state) => state.pauseRoutine)
  const resumeRoutine = useAppStore((state) => state.resumeRoutine)
  const logsByChild = useAppStore((state) => state.logsByChild)
  const loadChildLogs = useAppStore((state) => state.loadChildLogs)
  const markGoalCelebrated = useAppStore((state) => state.markGoalCelebrated)

  // Niños con rutina en ventana (US-7): resueltos ANTES de elegir perfil.
  const activeIds = useActiveChildIds()
  const activeChildren = useMemo(
    () => children.filter((profile) => activeIds.has(profile.id)),
    [children, activeIds],
  )
  const multiActive = activeChildren.length > 1
  const rememberedActive = activeChildren.some(
    (profile) => profile.id === settings?.lastChildId,
  )

  // Selector abierto manualmente; sin niño recordado se muestra solo.
  const [pickerOpen, setPickerOpen] = useState(false)
  const [gate, setGate] = useState<PendingGate | null>(null)

  const child =
    multiActive && (pickerOpen || !rememberedActive)
      ? null
      : activeChildren.length === 1
        ? activeChildren[0]
        : (children.find((profile) => profile.id === settings?.lastChildId) ??
          children[0])

  // Recuerda el último niño (persistido en ajustes): la recarga restaura
  // la selección durante la misma ventana (US-7).
  useEffect(() => {
    if (child && child.id !== settings?.lastChildId) {
      void selectChild(child.id)
    }
  }, [child, settings?.lastChildId, selectChild])

  // Historial del niño: alimenta la meta semanal (semana estelar, US-4).
  useEffect(() => {
    if (child) void loadChildLogs(child.id)
  }, [child, loadChildLogs])

  const engine = useExecutionEngine(child?.id)

  // Pantalla encendida mientras hay tarea en curso (sin lock en pausa).
  useWakeLock(engine.currentTask !== null && !engine.paused)

  // Señales: en pausa se suspenden; hasta cargar la sesión del día no se
  // sabe si hay pausa, así que se espera (semántica de catch-up intacta).
  const signalsMode: SignalsMode = engine.paused
    ? 'paused'
    : engine.active && !engine.sessionReady
      ? 'loading'
      : 'active'
  const pulse = useSignals(engine, {
    volumes: settings?.volumes ?? DEFAULT_SETTINGS.volumes,
    ttsVoiceId: settings?.ttsVoiceId,
    warningsMin: settings?.warningsMin ?? DEFAULT_SETTINGS.warningsMin,
  }, signalsMode)

  // Relance visual del pre-aviso: el anillo pulsa unos instantes aunque el
  // audio no pueda sonar (volumen 0, OS silenciado o TTS bloqueado).
  const [flashing, setFlashing] = useState(false)
  useEffect(() => {
    if (pulse.kind !== 'warning') return
    setFlashing(true)
    const timer = setTimeout(() => setFlashing(false), 2000)
    return () => clearTimeout(timer)
  }, [pulse.seq, pulse.kind])

  // Micro-celebración: una estrella vuela del botón al contador.
  const [flyingStar, setFlyingStar] = useState(false)

  const { active, now, currentTask, nextTask, nextRoutineToday } = engine

  // Ventanas vencidas sin marcar → entrada `missed` (inferencia tick a
  // tick, idempotente). Sin penalización visual: el dashboard no cambia.
  // `untracked` = la ventana venció antes de observar la rutina (catch-up).
  useEffect(() => {
    if (!active || !dayLog) return
    const missed = inferMissed(
      now,
      active,
      dayLog.entries,
      activeRoutineSeenAt ?? 0,
    )
    if (missed.length === 0) return
    void applyMissedEntries(missed)
  }, [active, now, dayLog, activeRoutineSeenAt, applyMissedEntries])

  const markedTaskIds = useMemo(
    () => new Set((dayLog?.entries ?? []).map((entry) => entry.taskId)),
    [dayLog],
  )
  const markable =
    active && dayLog?.childId === child?.id
      ? markableTaskAt(now, active, markedTaskIds)
      : null
  const stars = starsEarned(dayLog?.entries ?? [])

  // Semana estelar (US-4): estrellas de lunes a hoy; el log vivo de hoy
  // es más fresco que la copia de Dexie.
  const storedLogs = child ? (logsByChild[child.id] ?? []) : []
  const liveLog = dayLog && child && dayLog.childId === child.id ? dayLog : null
  const weekly = weeklyStars(Date.now(), storedLogs, liveLog)
  const goalPercent =
    child && child.weeklyGoalStars > 0
      ? Math.min(100, Math.round((weekly / child.weeklyGoalStars) * 100))
      : 0

  // Celebración de la meta: UNA por semana (marcador persistido en el
  // niño); jingle + confeti + voz en la cola global, sin solapar señales.
  const [goalParty, setGoalParty] = useState(false)
  useEffect(() => {
    if (!child || child.weeklyGoalStars <= 0) return
    if (weekly < child.weeklyGoalStars) return
    const key = weekKey(Date.now())
    if (child.goalCelebratedWeek === key) return

    setGoalParty(true)
    setTimeout(() => setGoalParty(false), 2500)
    enqueueCues(
      [
        { type: 'jingle', jingle: 'goal-reached' },
        {
          type: 'tts',
          text: child.goalRewardText
            ? es.voiceGoalReached(child.goalRewardText)
            : es.voiceGoalReachedDefault,
        },
      ],
      {
        sfxVolume: settings?.volumes.sfx ?? DEFAULT_SETTINGS.volumes.sfx,
        voiceVolume: settings?.volumes.voice ?? DEFAULT_SETTINGS.volumes.voice,
        ttsVoiceId: settings?.ttsVoiceId,
      },
    )
    void markGoalCelebrated(child.id, key)
  }, [child, weekly, settings, markGoalCelebrated])

  const handleDone = () => {
    if (!markable || !child) return
    navigator.vibrate?.(50)

    void markTask(markable.task.id, markable.status, Date.now())

    if (markable.status === 'on_time') {
      setFlyingStar(true)
      setTimeout(() => setFlyingStar(false), 700)
      // Celebración en la cola global: jingle → voz, sin solapar señales.
      enqueueCues(
        [
          { type: 'jingle', jingle: 'celebration' },
          { type: 'tts', text: es.voiceWellDone(child.name) },
        ],
        {
          sfxVolume: settings?.volumes.sfx ?? DEFAULT_SETTINGS.volumes.sfx,
          voiceVolume: settings?.volumes.voice ?? DEFAULT_SETTINGS.volumes.voice,
          ttsVoiceId: settings?.ttsVoiceId,
        },
      )
    }
  }

  // Gate rápido superado: ejecuta la acción de padre pendiente.
  const handleGatePass = () => {
    if (!gate) return
    if (gate.kind === 'pause') {
      void pauseRoutine()
    } else if (gate.kind === 'skip' && gate.taskId !== undefined) {
      void skipTask(gate.taskId, Date.now())
    }
    setGate(null)
  }

  if (!child) {
    // Varios niños en ventana y sin selección (o cambio manual): selector.
    if (multiActive) {
      return (
        <ChildPicker
          children={activeChildren}
          onSelect={(childId) => {
            setPickerOpen(false)
            void selectChild(childId)
          }}
        />
      )
    }
    return (
      <section className="rounded-card bg-white p-6 text-center shadow-cartoon sm:p-10">
        <h2 className="text-3xl font-black text-grape">{es.childTitle}</h2>
      </section>
    )
  }

  return (
    <section className="relative rounded-card bg-white p-6 text-center shadow-cartoon sm:p-8">
      <div className="flex items-center justify-center gap-3">
        <Avatar avatarId={child.avatarId} className="size-16 animate-float" />
        <h2 className="text-3xl font-black text-grape">
          {es.childHello(child.name)}
        </h2>
      </div>
      {active && (
        <p className="mt-2 inline-flex items-center gap-2 rounded-pill bg-star/25 px-4 py-1.5 font-extrabold text-ink">
          <StarIcon className="size-6 text-star" />
          {es.childStarsLabel(stars)}
        </p>
      )}

      {active && engine.paused && (
        <p className="mt-2 inline-flex rounded-pill bg-sun/30 px-4 py-1.5 font-extrabold text-ink">
          {es.routinePaused}
        </p>
      )}

      {child.weeklyGoalStars > 0 && (
        <div className="mt-3">
          <div
            role="progressbar"
            aria-label={es.childGoalProgressLabel(child.weeklyGoalStars)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={goalPercent}
            className="h-4 overflow-hidden rounded-pill bg-grape/10"
          >
            <div
              className="h-full rounded-pill bg-star"
              style={{ width: `${goalPercent}%` }}
            />
          </div>
          <p className="mt-1 font-extrabold text-ink/70">
            {es.childGoalProgress(weekly, child.weeklyGoalStars)}
          </p>
          {child.goalRewardText && (
            <p className="mt-0.5 text-sm font-bold text-grape">
              {es.childGoalReward(child.goalRewardText)}
            </p>
          )}
        </div>
      )}

      {goalParty && (
        <div>
          <Confetti />
          <p className="animate-pop mt-2 text-2xl font-black text-mint-deep">
            {es.goalCelebrationTitle}
          </p>
        </div>
      )}

      {/* Acciones de padre del día (gate rápido de multiplicación). */}
      {(multiActive || engine.paused || (active && engine.sessionReady) || markable) && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {multiActive && (
            <ActionPill onClick={() => setPickerOpen(true)}>
              {es.switchChild}
            </ActionPill>
          )}
          {engine.paused ? (
            <ActionPill onClick={() => void resumeRoutine()}>
              {es.resumeRoutine}
            </ActionPill>
          ) : active && engine.sessionReady ? (
            <ActionPill onClick={() => setGate({ kind: 'pause' })}>
              {es.pauseRoutine}
            </ActionPill>
          ) : null}
          {markable && (
            <ActionPill
              onClick={() =>
                setGate({ kind: 'skip', taskId: markable.task.id })
              }
            >
              {es.skipTask}
            </ActionPill>
          )}
        </div>
      )}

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
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(currentTask.progress * 100)}
            className="mt-4 h-4 overflow-hidden rounded-pill bg-grape/10"
          >
            <div
              className="h-full rounded-pill bg-mint"
              style={{ width: `${Math.round(currentTask.progress * 100)}%` }}
            />
          </div>
        </div>
      ) : active && nextTask ? (
        <div className="mt-2">
          <p className="mt-4 font-extrabold text-mint-deep">{es.childUpNext}</p>
          <TaskHeadline task={nextTask.task} />
          <p className="mt-2 inline-block rounded-pill bg-sun/30 px-4 py-2 font-extrabold tabular-nums text-ink">
            {es.childStartsIn(formatCountdown(nextTask.startsInMs))}
          </p>
        </div>
      ) : active ? (
        // Gracia posterior: la rutina de hoy ya no tiene tareas por venir.
        <p className="mt-6 inline-block rounded-pill bg-mint/20 px-4 py-2 font-extrabold text-mint-deep">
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

      {markable && (
        <button
          type="button"
          onClick={handleDone}
          className="mt-4 block h-[60vh] w-full rounded-pill bg-mint text-6xl font-black text-ink shadow-cartoon transition-transform active:scale-95"
        >
          {es.doneButton}
        </button>
      )}

      {flyingStar && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-8 flex justify-center"
        >
          <StarIcon className="size-16 animate-star-fly text-star" />
        </div>
      )}

      {gate && (
        <QuickGate
          onPass={handleGatePass}
          onCancel={() => setGate(null)}
        />
      )}
    </section>
  )
}
