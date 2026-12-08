/**
 * Selección de voces TTS en español (PRD §3): filtrar `es-*`, priorizar
 * las locales del dispositivo. Funciones puras sobre un subconjunto de
 * `SpeechSynthesisVoice` para poder testearlas sin navegador.
 */
export interface VoiceLike {
  voiceURI: string
  name: string
  lang: string
  localService: boolean
}

export function isSpanishVoice(voice: VoiceLike): boolean {
  return voice.lang.toLowerCase().startsWith('es')
}

export function pickSpanishVoices(voices: readonly VoiceLike[]): VoiceLike[] {
  return voices.filter(isSpanishVoice)
}

/**
 * Voz por defecto (PRD §3): la primera `es-*` con `localService: true`;
 * si ninguna es local, la primera `es-*` disponible.
 */
export function pickDefaultVoice(voices: readonly VoiceLike[]): VoiceLike | null {
  const spanish = pickSpanishVoices(voices)
  return spanish.find((voice) => voice.localService) ?? spanish[0] ?? null
}
