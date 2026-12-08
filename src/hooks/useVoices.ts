import { useEffect, useState } from 'react'
import { pickSpanishVoices, type VoiceLike } from '../lib/voices'

/**
 * Voces TTS `es-*` del dispositivo (PRD §3). `getVoices()` carga en asíncrono
 * en Chrome: se relee al publicarse `voiceschanged`.
 */
export function useSpanishVoices(): VoiceLike[] {
  const [voices, setVoices] = useState<VoiceLike[]>([])

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const load = () =>
      setVoices(
        pickSpanishVoices(window.speechSynthesis.getVoices() as VoiceLike[]),
      )
    load()
    window.speechSynthesis.addEventListener('voiceschanged', load)
    return () =>
      window.speechSynthesis.removeEventListener('voiceschanged', load)
  }, [])

  return voices
}
