import { useEffect, useRef } from 'react'

/**
 * Screen Wake Lock (PRD US-5): mantiene la pantalla encendida mientras hay
 * tarea en curso. `lib.dom` de este TS no tipa la API, así que se define el
 * mínimo estructural y se estrecha desde `unknown` (regla de boundaries).
 */
interface WakeLockSentinelLike {
  released: boolean
  release: () => Promise<void>
}

interface WakeLockApi {
  request: (type: 'screen') => Promise<WakeLockSentinelLike>
}

function isWakeLockApi(value: unknown): value is WakeLockApi {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { request?: unknown }).request === 'function'
  )
}

function getWakeLockApi(): WakeLockApi | null {
  if (!('wakeLock' in navigator)) return null
  const candidate: unknown = (navigator as { wakeLock?: unknown }).wakeLock
  return isWakeLockApi(candidate) ? candidate : null
}

/** true si el navegador soporta Screen Wake Lock (para el aviso del padre). */
export function isWakeLockSupported(): boolean {
  return getWakeLockApi() !== null
}

/**
 * Solicita el lock de pantalla mientras `active` (tarea en curso sin pausa).
 * Al perder la tarea, pausar o desmontar se libera; al volver a la app
 * (`visibilitychange` visible) se re-adquiere — el navegador libera el lock
 * al ocultar la pestaña. Fallo silencioso: sin permiso o API rota, el motor
 * de rutinas sigue funcionando igual.
 */
export function useWakeLock(active: boolean): void {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null)

  useEffect(() => {
    if (!active) return

    let cancelled = false
    const acquire = async (): Promise<void> => {
      if (sentinelRef.current && !sentinelRef.current.released) return
      const api = getWakeLockApi()
      if (!api) return
      try {
        const sentinel = await api.request('screen')
        if (!cancelled) sentinelRef.current = sentinel
      } catch {
        // Sin wake lock: la rutina sigue (fallo silencioso).
      }
    }

    void acquire()

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void acquire()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisibility)
      const sentinel = sentinelRef.current
      sentinelRef.current = null
      if (sentinel) void sentinel.release().catch(() => {})
    }
  }, [active])
}
