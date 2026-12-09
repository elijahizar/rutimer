import type { Page } from '@playwright/test'

/**
 * Stub compartido de audio para los specs E2E que asierten señales
 * (issue #10, chore): reemplaza `AudioContext` y `speechSynthesis` y
 * graba cada reproducción en `window.__signals`.
 *
 * - `speechSynthesis` es un accessor de solo lectura en Window: se
 *   reemplaza con `Object.defineProperty`, no con asignación.
 * - La cola resuelve cada voz al instante (`onend`, NO `onended`), así
 *   avanza también con el reloj de Playwright en pausa.
 * - Los jingles se deducen por el tamaño del WAV decodificado
 *   (`JINGLE_BYTES`): si se regeneran los jingles, actualizar el mapa.
 */

export interface SignalEvent {
  type: 'jingle' | 'tts'
  id?: string
  text?: string
  voice?: string
}

export const JINGLE_BYTES: Record<string, string> = {
  '80306': 'task-start',
  '52966': 'pre-warning',
  '56492': 'task-change',
  '95300': 'celebration',
  '97948': 'goal-reached',
  '37970': 'bonus',
}

export async function installAudioStub(page: Page): Promise<void> {
  await page.addInitScript((jingleBytes) => {
    const signals: Array<Record<string, string>> = []
    Object.assign(window, { __signals: signals })

    class FakeBufferSource {
      buffer: { id: string } | null = null
      onended: (() => void) | null = null
      connect() {
        return { connect() {} }
      }
      start() {
        signals.push({ type: 'jingle', id: this.buffer?.id ?? 'unknown' })
        // Jingle instantáneo: la cola avanza al siguiente cue sin esperar.
        this.onended?.()
      }
    }

    class FakeAudioContext {
      state = 'running'
      destination = {}
      resume() {
        return Promise.resolve()
      }
      decodeAudioData(buffer: ArrayBuffer) {
        const id = jingleBytes[String(buffer.byteLength)] ?? 'unknown'
        return Promise.resolve({ id, duration: 0.6 })
      }
      createBufferSource() {
        return new FakeBufferSource()
      }
      createGain() {
        return { gain: { value: 1 }, connect() {} }
      }
    }
    Object.assign(window, { AudioContext: FakeAudioContext })

    class FakeUtterance {
      text: string
      volume = 1
      lang = ''
      voice: { voiceURI: string } | null = null
      onend: (() => void) | null = null
      onerror: (() => void) | null = null
      constructor(text: string) {
        this.text = text
      }
    }
    Object.assign(window, { SpeechSynthesisUtterance: FakeUtterance })

    const fakeVoices = [
      { voiceURI: 'es-ES-local', name: 'Spanish Local', lang: 'es-ES', localService: true },
      { voiceURI: 'es-MX-cloud', name: 'Spanish MX', lang: 'es-MX', localService: false },
    ]
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => fakeVoices,
        speak: (utterance: {
          text: string
          volume: number
          voice: { voiceURI: string } | null
          onend: (() => void) | null
        }) => {
          // El cebado de voz va a volumen 0: no es una señal audible (#17).
          if (utterance.volume > 0) {
            signals.push({
              type: 'tts',
              text: utterance.text,
              voice: utterance.voice?.voiceURI ?? '',
            })
          }
          utterance.onend?.()
        },
        cancel() {},
        addEventListener() {},
        removeEventListener() {},
      },
    })
  }, JINGLE_BYTES)
}

export async function readSignals(page: Page): Promise<SignalEvent[]> {
  return page.evaluate(
    () =>
      (window as unknown as { __signals?: SignalEvent[] }).__signals ?? [],
  )
}

/**
 * Stub de Screen Wake Lock (issue #10): define `navigator.wakeLock` antes
 * de cargar la app y graba cada `request`/`release` en `window.__wakelock`.
 * El sentinel simula la liberación del navegador (`markBrowserReleased`) y
 * la re-adquisición se dispara con un `visibilitychange` sintético.
 */
export interface WakeLockState {
  requests: number
  releases: number
}

export async function installWakeLockStub(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const state = {
      requests: 0,
      releases: 0,
      sentinel: null as { released: boolean; release: () => Promise<void> } | null,
    }
    Object.assign(window, { __wakelock: state })

    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: {
        request: () => {
          state.requests += 1
          const sentinel = {
            released: false,
            release: () => {
              sentinel.released = true
              state.releases += 1
              return Promise.resolve()
            },
          }
          state.sentinel = sentinel
          return Promise.resolve(sentinel)
        },
      },
    })
  })
}

export async function readWakeLock(page: Page): Promise<WakeLockState> {
  return page.evaluate(() => {
    const state = (window as unknown as { __wakelock?: WakeLockState })
      .__wakelock
    return {
      requests: state?.requests ?? 0,
      releases: state?.releases ?? 0,
    }
  })
}

/**
 * Simula que el navegador liberó el lock (pestaña oculta) y avisa a la app
 * de que volvió a estar visible: la re-adquisición debe pedir otro lock.
 */
export async function simulateReturnFromBackground(page: Page): Promise<void> {
  await page.evaluate(() => {
    const state = (window as unknown as { __wakelock?: { sentinel: { released: boolean } | null } })
      .__wakelock
    if (state?.sentinel) state.sentinel.released = true
    document.dispatchEvent(new Event('visibilitychange'))
  })
}
