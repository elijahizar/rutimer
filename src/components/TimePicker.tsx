import { useState } from 'react'
import { es } from '../i18n/es'

const MINUTES_PER_DAY = 1440
const STEP = 5

/** Render local `HH:MM` desde minutos desde medianoche (PRD §4). */
export function formatMinutes(total: number): string {
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

/**
 * Parse de hora tecleada: acepta "7", "730", "07:30", "19:35"… Devuelve
 * minutos desde medianoche, o null si no es una hora válida (el picker
 * revierte al valor anterior en vez de quedarse en un estado roto).
 */
export function parseClockInput(text: string): number | null {
  const digits = text.replace(/\D/g, '')
  if (digits.length === 0 || digits.length > 4) return null

  let hours: number
  let minutes: number
  if (digits.length <= 2) {
    hours = Number(digits)
    minutes = 0
  } else if (digits.length === 3) {
    hours = Number(digits.slice(0, 1))
    minutes = Number(digits.slice(1))
  } else {
    hours = Number(digits.slice(0, 2))
    minutes = Number(digits.slice(2))
  }

  if (hours > 23 || minutes > 59) return null
  return hours * 60 + minutes
}

interface TimePickerProps {
  minutes: number
  /** Se llama con el nuevo valor ya con wrap 0–1439 en pasos de 5. */
  onChange: (minutes: number) => void
  /** Etiqueta accesible (p. ej. «Hora de Despertarse»). */
  label: string
}

/**
 * Selector de hora táctil y de teclado: botones −5/+5 con wrap 0–1439 y un
 * input `HH:MM` que valida al salir (blur/Enter); las flechas ↑/↓ también
 * mueven en pasos de 5. Sin `input[type=time]` (ADR-0003).
 */
export default function TimePicker({ minutes, onChange, label }: TimePickerProps) {
  // Borrador en curso mientras se teclea; null = mostrar el valor real.
  const [draft, setDraft] = useState<string | null>(null)

  const wrap = (value: number) =>
    (((value % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY)

  const step = (delta: number) => {
    const base = draft === null ? null : parseClockInput(draft)
    onChange(wrap((base ?? minutes) + delta))
    setDraft(null)
  }

  const commit = (text: string) => {
    const parsed = parseClockInput(text)
    if (parsed !== null) onChange(parsed)
    setDraft(null)
  }

  const buttonBase =
    'size-11 shrink-0 rounded-pill bg-grape/10 font-black text-grape transition-transform active:scale-95 hover:bg-grape/20 hover:text-grape-deep'

  return (
    <div role="group" aria-label={label} className="flex items-center gap-1.5">
      <button
        type="button"
        className={buttonBase}
        aria-label={es.timeLess}
        // Sin robar el foco al input: se puede teclear y usar botones seguidos.
        onPointerDown={(event) => event.preventDefault()}
        onClick={() => step(-STEP)}
      >
        {es.timeLessGlyph}
      </button>
      <input
        value={draft ?? formatMinutes(minutes)}
        aria-label={label}
        inputMode="numeric"
        maxLength={5}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onBlur={(event) => commit(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            commit(event.currentTarget.value)
            event.currentTarget.blur()
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            step(STEP)
          } else if (event.key === 'ArrowDown') {
            event.preventDefault()
            step(-STEP)
          }
        }}
        className="w-20 rounded-pill bg-grape/10 px-1 py-1 text-center text-xl font-black tabular-nums text-ink outline-grape"
      />
      <button
        type="button"
        className={buttonBase}
        aria-label={es.timeMore}
        onPointerDown={(event) => event.preventDefault()}
        onClick={() => step(STEP)}
      >
        {es.timeMoreGlyph}
      </button>
    </div>
  )
}
