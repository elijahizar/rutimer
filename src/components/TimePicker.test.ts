import { describe, expect, it } from 'vitest'
import { formatMinutes, parseClockInput } from './TimePicker'

describe('parseClockInput', () => {
  it('acepta HH:MM con o sin dos puntos', () => {
    expect(parseClockInput('07:00')).toBe(420)
    expect(parseClockInput('7:00')).toBe(420)
    expect(parseClockInput('1935')).toBe(19 * 60 + 35)
    expect(parseClockInput('19:35')).toBe(19 * 60 + 35)
  })

  it('deduce la hora de dígitos cortos mientras se teclea', () => {
    expect(parseClockInput('7')).toBe(420)
    expect(parseClockInput('12')).toBe(720)
    expect(parseClockInput('730')).toBe(7 * 60 + 30)
    expect(parseClockInput('0035')).toBe(35)
  })

  it('rechaza horas o minutos imposibles', () => {
    expect(parseClockInput('2460')).toBeNull()
    expect(parseClockInput('1975')).toBeNull()
    expect(parseClockInput('45')).toBeNull()
  })

  it('rechaza basura y vacío', () => {
    expect(parseClockInput('')).toBeNull()
    expect(parseClockInput('abc')).toBeNull()
    expect(parseClockInput(':::')).toBeNull()
  })

  it('round-trip con formatMinutes', () => {
    for (const minutes of [0, 420, 1175, 1439]) {
      expect(parseClockInput(formatMinutes(minutes))).toBe(minutes)
    }
  })
})

describe('formatMinutes', () => {
  it('render local HH:MM con padding', () => {
    expect(formatMinutes(0)).toBe('00:00')
    expect(formatMinutes(420)).toBe('07:00')
    expect(formatMinutes(1439)).toBe('23:59')
  })
})
