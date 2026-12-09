import { useState, type FormEvent } from 'react'
import { es } from '../i18n/es'
import { isValidPin } from '../lib/pin'
import { useAppStore } from '../stores/app'
import PinInput from './PinInput'

interface ParentGateProps {
  onCancel: () => void
  onUnlocked: () => void
}

export default function ParentGate({ onCancel, onUnlocked }: ParentGateProps) {
  const unlockParent = useAppStore((state) => state.unlockParent)

  const [pin, setPin] = useState('')
  const [error, setError] = useState(false)
  const [verifying, setVerifying] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (verifying) return

    if (!isValidPin(pin)) {
      setError(true)
      return
    }

    setError(false)
    setVerifying(true)

    const valid = await unlockParent(pin)
    setVerifying(false)

    if (valid) {
      onUnlocked()
    } else {
      setPin('')
      setError(true)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="parent-gate-title"
    >
      <div className="w-full max-w-sm rounded-card bg-white p-6 shadow-cartoon">
        <h2
          id="parent-gate-title"
          className="text-3xl font-black text-grape"
        >
          {es.parentGateTitle}
        </h2>
        <p className="mt-2 font-semibold text-ink/70">{es.parentGateIntro}</p>

        <form className="mt-5 grid gap-4" onSubmit={handleSubmit}>
          <PinInput
            id="parent-gate-pin"
            label={es.parentGatePinLabel}
            value={pin}
            onChange={(value) => {
              setPin(value)
              setError(false)
            }}
            autoComplete="current-password"
            autoFocus
            disabled={verifying}
            invalid={error}
          />

          {error && (
            <p className="text-sm font-bold text-coral-deep" role="alert">
              {es.parentGateError}
            </p>
          )}

          <button
            type="submit"
            disabled={verifying}
            className="w-full rounded-pill bg-grape px-6 py-3 text-lg font-extrabold text-white shadow-cartoon transition-transform hover:bg-grape-deep active:scale-[0.98] disabled:cursor-wait disabled:opacity-60"
          >
            {verifying ? es.parentGateVerifying : es.parentGateSubmit}
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={verifying}
            className="rounded-pill bg-cream px-4 py-2 text-sm font-extrabold text-ink/70 transition-colors hover:bg-sun/40 disabled:opacity-50"
          >
            {es.parentGateCancel}
          </button>
        </form>
      </div>
    </div>
  )
}
