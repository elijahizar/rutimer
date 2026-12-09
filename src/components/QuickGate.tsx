import { useMemo, useState, type FormEvent } from 'react'
import { es } from '../i18n/es'
import { useAppStore } from '../stores/app'

interface QuickGateProps {
  /** Acción a ejecutar cuando el adulto resuelve la multiplicación. */
  onPass: () => void
  onCancel: () => void
}

/** Factor aleatorio 2–9: multiplicación de una cifra, estándar de gate. */
function randomFactor(): number {
  return 2 + Math.floor(Math.random() * 8)
}

/**
 * Gate rápido de ejecución (PRD §3): una multiplicación basta para acciones
 * del día (pausar, saltar); la edición y la salida siguen tras el PIN
 * completo. No persiste nada: es un disuasorio, no un candado.
 */
export default function QuickGate({ onPass, onCancel }: QuickGateProps) {
  const status = useAppStore((state) => state.status)

  const [a, b] = useMemo(() => [randomFactor(), randomFactor()], [])
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState(false)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (Number.parseInt(answer, 10) === a * b) {
      onPass()
      return
    }
    setError(true)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-gate-title"
    >
      <div className="w-full max-w-sm rounded-card bg-white p-6 shadow-cartoon">
        <h2 id="quick-gate-title" className="text-3xl font-black text-grape">
          {es.quickGateTitle}
        </h2>
        <p className="mt-2 font-semibold text-ink/70">{es.quickGateIntro}</p>

        <form className="mt-5 grid gap-4" onSubmit={handleSubmit}>
          <p
            className="rounded-blob bg-cream px-4 py-3 text-center text-2xl font-black tabular-nums text-ink"
            aria-label={es.quickGateQuestion(a, b)}
          >
            {es.quickGateQuestion(a, b)}
          </p>

          <div>
            <label
              htmlFor="quick-gate-answer"
              className="text-sm font-extrabold text-ink/70"
            >
              {es.quickGateAnswerLabel}
            </label>
            <input
              id="quick-gate-answer"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              value={answer}
              aria-invalid={error || undefined}
              disabled={status === 'error'}
              onChange={(event) => {
                setAnswer(event.currentTarget.value)
                setError(false)
              }}
              className={`mt-2 w-full rounded-blob border-2 bg-white px-4 py-3 text-center text-2xl font-black tabular-nums text-ink outline-none transition focus:ring-4 disabled:opacity-50 ${
                error
                  ? 'border-coral focus:border-coral focus:ring-coral/20'
                  : 'border-ink/10 focus:border-grape focus:ring-grape/20'
              }`}
            />
          </div>

          {error && (
            <p className="text-sm font-bold text-coral-deep" role="alert">
              {es.quickGateError}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-pill bg-grape px-6 py-3 text-lg font-extrabold text-white shadow-cartoon transition-transform hover:bg-grape-deep active:scale-[0.98]"
          >
            {es.quickGateSubmit}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-pill bg-cream px-4 py-2 text-sm font-extrabold text-ink/70 transition-colors hover:bg-sun/40"
          >
            {es.quickGateCancel}
          </button>
        </form>
      </div>
    </div>
  )
}
