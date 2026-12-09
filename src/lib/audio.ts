/**
 * Reproducción de señales (PRD §3–4): Web Audio para los jingles bundled
 * y `speechSynthesis` para la voz. Cola FIFO que espera cada cue, así
 * jingle y voz NUNCA se solapan (señal audible ≤ 2 s: jingles ≤ 1.2 s
 * por construcción, la voz arranca justo al acabar el jingle).
 *
 * Degradación elegante: sin `AudioContext`, sin `speechSynthesis`, volumen
 * a 0 o sin voz `es-*` → la cue se descarta y la animación cumple (el
 * aviso en modo padre cubre el caso de las voces).
 */
import {
  signalToCues,
  type Cue,
  type JingleId,
  type Signal,
} from './signals'
import { pickDefaultVoice, pickSpanishVoices, type VoiceLike } from './voices'

export interface PlayOptions {
  sfxVolume: number
  voiceVolume: number
  ttsVoiceId?: string
}

let audioCtx: AudioContext | null = null
let unlockListenersAttached = false

/**
 * Caché de voces `es-*`. En Android `getVoices()` puede devolver `[]` hasta
 * que el motor TTS carga (o tras reanudar la PWA): se conserva la última
 * lista buena y se refresca con `voiceschanged`.
 */
let cachedSpanishVoices: VoiceLike[] = []
let voicesWarm = false

function readSpanishVoices(): VoiceLike[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return cachedSpanishVoices
  }
  const voices = window.speechSynthesis.getVoices() as VoiceLike[]
  if (voices.length > 0) {
    cachedSpanishVoices = pickSpanishVoices(voices)
  }
  return cachedSpanishVoices
}

function warmVoices(): void {
  if (voicesWarm) return
  voicesWarm = true
  readSpanishVoices()
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.addEventListener('voiceschanged', readSpanishVoices)
  }
}

warmVoices()

let speechPrimed = false

/**
 * Ceba `speechSynthesis` dentro de un gesto real (misma política de autoplay
 * que el AudioContext): una locución muda desbloquea el motor para las
 * señales automáticas del dashboard, que no nacen de un clic.
 */
function primeSpeech(): void {
  if (
    speechPrimed ||
    typeof window === 'undefined' ||
    !('speechSynthesis' in window)
  ) {
    return
  }
  speechPrimed = true
  try {
    // Algunos Android solo publican las voces tras el primer gesto.
    readSpanishVoices()
    const utterance = new SpeechSynthesisUtterance('.')
    utterance.volume = 0
    utterance.lang = 'es-ES'
    window.speechSynthesis.speak(utterance)
  } catch {
    speechPrimed = false
  }
}

if (typeof document !== 'undefined') {
  const unlock = () => {
    primeSpeech()
    document.removeEventListener('pointerdown', unlock)
    document.removeEventListener('keydown', unlock)
  }
  document.addEventListener('pointerdown', unlock)
  document.addEventListener('keydown', unlock)
}

/**
 * Contexto compartido (latencia baja, un solo destino). La política de
 * autoplay puede dejarlo `suspended`: se reanuda en el primer gesto del
 * usuario, que en el flujo real es pulsar «Modo Niño».
 */
function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AudioContextCtor = window.AudioContext
  if (!AudioContextCtor) return null
  if (audioCtx === null) audioCtx = new AudioContextCtor()
  if (audioCtx.state === 'suspended' && !unlockListenersAttached) {
    unlockListenersAttached = true
    const unlock = () => {
      if (audioCtx?.state === 'suspended') void audioCtx.resume()
    }
    document.addEventListener('pointerdown', unlock)
    document.addEventListener('keydown', unlock)
  }
  return audioCtx
}

/** Jingles decodificados una vez y reutilizados en cada señal. */
const jingleCache = new Map<JingleId, Promise<AudioBuffer | null>>()

function loadJingle(ctx: AudioContext, id: JingleId): Promise<AudioBuffer | null> {
  const cached = jingleCache.get(id)
  if (cached) return cached
  // `BASE_URL` respeta la base del deploy (GitHub Pages sirve bajo /rutimer/).
  const pending = fetch(`${import.meta.env.BASE_URL}audio/${id}.wav`)
    .then((response) => {
      if (!response.ok) throw new Error(`jingle-${id}`)
      return response.arrayBuffer()
    })
    .then((buffer) => ctx.decodeAudioData(buffer))
    .catch(() => null)
  jingleCache.set(id, pending)
  return pending
}

/** Suena un jingle al volumen de efectos; resuelve al terminar el buffer. */
export async function playJingle(id: JingleId, volume: number): Promise<void> {
  if (volume <= 0) return
  const ctx = getAudioContext()
  if (!ctx) return
  const buffer = await loadJingle(ctx, id)
  if (!buffer) return
  await new Promise<void>((resolve) => {
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const gain = ctx.createGain()
    gain.gain.value = Math.min(1, Math.max(0, volume))
    source.connect(gain).connect(ctx.destination)
    source.onended = () => resolve()
    source.start()
  })
}

function findVoice(voiceId: string | undefined): VoiceLike | null {
  const voices = readSpanishVoices()
  if (voiceId) {
    const selected = voices.find((voice) => voice.voiceURI === voiceId)
    if (selected) return selected
  }
  return pickDefaultVoice(voices)
}

/**
 * Habla una frase con la voz `es-*` elegida (o la por defecto del
 * dispositivo). Resuelve al terminar; sin voz española disponible se
 * degrada en silencio (el modo padre avisa de cómo instalarla).
 */
export function speak(
  text: string,
  voiceId: string | undefined,
  volume: number,
): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve()
      return
    }
    const safeVolume = Number.isFinite(volume)
      ? Math.min(1, Math.max(0, volume))
      : 1
    if (safeVolume <= 0) {
      resolve()
      return
    }
    const voice = findVoice(voiceId)
    if (!voice) {
      resolve()
      return
    }
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = voice.lang
    utterance.volume = safeVolume
    utterance.voice = voice as SpeechSynthesisVoice
    utterance.onend = () => resolve()
    utterance.onerror = () => resolve()
    window.speechSynthesis.speak(utterance)
    // iOS PWA a veces no emite `onend`: tope de seguridad para que la cola
    // nunca se atasque (≈120 ms por carácter, mínimo 4 s).
    setTimeout(resolve, Math.max(4_000, text.length * 120))
  })
}

/** Cola global: cada señal se reproduce tras la anterior, sin solape. */
let queueTail: Promise<void> = Promise.resolve()

/**
 * Encola cues sueltos (jingle → voz, en orden). La celebración del
 * «¡Hecho!» reutiliza la misma cola: nunca solapa con otra señal.
 */
export function enqueueCues(cues: Cue[], options: PlayOptions): void {
  queueTail = queueTail
    .then(async () => {
      for (const cue of cues) {
        if (cue.type === 'jingle') {
          await playJingle(cue.jingle, options.sfxVolume)
        } else {
          await speak(cue.text, options.ttsVoiceId, options.voiceVolume)
        }
      }
    })
    .catch(() => {
      // Una señal rota nunca debe frenar el motor: se descarta y sigue.
    })
}

export function enqueueSignal(signal: Signal, options: PlayOptions): void {
  enqueueCues(signalToCues(signal), options)
}
