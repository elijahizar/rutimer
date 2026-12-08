import { useEffect, useRef, useState } from 'react'
import { enqueueSignal } from '../lib/audio'
import { dateKey } from '../lib/engine'
import { detectSignals, type SignalKind } from '../lib/signals'
import type { Volumes } from '../types'
import type { EngineSnapshot } from './useExecutionEngine'

export interface SignalPulse {
  /** Incrementa con cada señal: usar como dep/key para relanzar animaciones. */
  seq: number
  kind: SignalKind | null
  /** Solo en pre-avisos: los minutos que anunció la señal. */
  minutesLeft: number | null
}

export interface SignalOptions {
  volumes: Volumes
  ttsVoiceId?: string
  warningsMin: number[]
}

/**
 * Detecta transiciones del motor tick a tick (tarea previa y avisos ya
 * disparados viven en refs, no en estado) y encola las señales en orden.
 * Expone un pulso por señal para que el dashboard relance animaciones:
 * si el audio no puede sonar (OS silenciado, volumen 0, TTS bloqueado),
 * la animación sigue cumpliendo (PRD US-5).
 */
export function useSignals(
  engine: EngineSnapshot,
  options: SignalOptions,
): SignalPulse {
  const [pulse, setPulse] = useState<SignalPulse>({
    seq: 0,
    kind: null,
    minutesLeft: null,
  })
  const prevTaskRef = useRef<EngineSnapshot['currentTask']>(null)
  const firedRef = useRef<Set<string>>(new Set())

  const { currentTask, now } = engine
  const { volumes, ttsVoiceId, warningsMin } = options

  useEffect(() => {
    const fired = firedRef.current
    const { signals, fired: newlyFired } = detectSignals(
      prevTaskRef.current,
      currentTask,
      warningsMin,
      dateKey(now),
      fired,
    )
    prevTaskRef.current = currentTask
    for (const key of newlyFired) fired.add(key)

    for (const signal of signals) {
      enqueueSignal(signal, {
        sfxVolume: volumes.sfx,
        voiceVolume: volumes.voice,
        ttsVoiceId,
      })
      setPulse((previous) => ({
        seq: previous.seq + 1,
        kind: signal.kind,
        minutesLeft: signal.kind === 'warning' ? signal.minutesLeft : null,
      }))
    }
  }, [currentTask, now, warningsMin, volumes.sfx, volumes.voice, ttsVoiceId])

  return pulse
}
