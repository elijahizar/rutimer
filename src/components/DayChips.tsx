import { es } from '../i18n/es'

/** Orden de visualización L M X J V S D (índices `Date.getDay()`, 0 = domingo). */
const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const

interface DayChipsProps {
  days: number[]
  onToggle: (day: number) => void
}

/** Chips de días por rutina; el estado activo se comunica con `aria-pressed`. */
export default function DayChips({ days, onToggle }: DayChipsProps) {
  return (
    <div role="group" aria-label={es.routineDaysLabel} className="flex flex-wrap gap-2">
      {DISPLAY_ORDER.map((day) => {
        const active = days.includes(day)
        return (
          <button
            key={day}
            type="button"
            aria-pressed={active}
            aria-label={es.dayNames[day]}
            onClick={() => onToggle(day)}
            className={`size-11 rounded-pill text-base font-black transition-transform active:scale-95 ${
              active
                ? 'bg-mint text-white shadow-cartoon'
                : 'bg-white text-ink/60 hover:bg-cream'
            }`}
          >
            {es.dayLetters[day]}
          </button>
        )
      })}
    </div>
  )
}
