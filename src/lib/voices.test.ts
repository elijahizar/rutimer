import { describe, expect, it } from 'vitest'
import { isSpanishVoice, pickDefaultVoice, pickSpanishVoices } from './voices'

function voice(voiceURI: string, lang: string, localService: boolean) {
  return { voiceURI, name: voiceURI, lang, localService }
}

const CATALOG = [
  voice('en-US-1', 'en-US', true),
  voice('es-MX-1', 'es-MX', false),
  voice('es-ES-local', 'es-ES', true),
  voice('es-ES-cloud', 'es-ES', false),
]

describe('isSpanishVoice', () => {
  it('acepta cualquier variante es-*', () => {
    expect(isSpanishVoice(voice('x', 'es-ES', true))).toBe(true)
    expect(isSpanishVoice(voice('x', 'es-MX', false))).toBe(true)
    expect(isSpanishVoice(voice('x', 'en-US', true))).toBe(false)
  })
})

describe('pickSpanishVoices', () => {
  it('filtra solo las voces en español', () => {
    expect(pickSpanishVoices(CATALOG).map((v) => v.voiceURI)).toEqual([
      'es-MX-1',
      'es-ES-local',
      'es-ES-cloud',
    ])
  })
})

describe('pickDefaultVoice', () => {
  it('prefiere la primera es-* con localService (PRD §3)', () => {
    expect(pickDefaultVoice(CATALOG)?.voiceURI).toBe('es-ES-local')
  })

  it('sin voces locales cae a la primera es-* disponible', () => {
    const remote = [voice('en-1', 'en-US', true), voice('es-MX-1', 'es-MX', false)]
    expect(pickDefaultVoice(remote)?.voiceURI).toBe('es-MX-1')
  })

  it('sin voces en español devuelve null (degradación a jingle)', () => {
    expect(pickDefaultVoice([voice('en-1', 'en-US', true)])).toBeNull()
    expect(pickDefaultVoice([])).toBeNull()
  })
})
