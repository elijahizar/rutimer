import { es } from '../i18n/es'

const MINUTES_PER_DAY = 1440
const STEP = 5

/** Render local `HH:MM` desde minutos desde medianoche (PRD §4). */
export function formatMinutes(total: number): string {
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

interface TimePickerProps {
  minutes: number
  /** Se llama con el nuevo valor ya con wrap 0–1439 en pasos de 5. */
  onChange: (minutes: number) => void
  /** Etiqueta accesible (p. ej. «Hora de Despertarse»). */
  label: string
}

/** Selector de hora táctil: grandes botones −5/+5, sin `input[type=time]`. */
export default function TimePicker({ minutes, onChange, label }: TimePickerProps) {
  const step = (delta: number) => {
    const next = (((minutes + delta) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
    onChange(next)
  }

  const buttonBase =
    'size-11 shrink-0 rounded-pill bg-grape/10 font-black text-grape transition-transform active:scale-95 hover:bg-grape/20'

  return (
    <div role="group" aria-label={label} className="flex items-center gap-1.5">
      <button type="button" className={buttonBase} aria-label={es.timeLess} onClick={() => step(-STEP)}>
        {es.timeLessGlyph}
      </button>
      <span className="min-w-14 text-center text-lg font-black tabular-nums text-ink">
        {formatMinutes(minutes)}
      </span>
      <button type="button" className={buttonBase} aria-label={es.timeMore} onClick={() => step(STEP)}>
        {es.timeMoreGlyph}
      </button>
    </div>
  )
}
