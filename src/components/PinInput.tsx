import { PIN_LENGTH } from '../lib/pin'

interface PinInputProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete?: 'new-password' | 'current-password' | 'off'
  autoFocus?: boolean
  disabled?: boolean
  hint?: string
  invalid?: boolean
}

export default function PinInput({
  id,
  label,
  value,
  onChange,
  autoComplete = 'off',
  autoFocus = false,
  disabled = false,
  hint,
  invalid = false,
}: PinInputProps) {
  const hintId = hint ? `${id}-hint` : undefined

  return (
    <div>
      <label htmlFor={id} className="text-sm font-extrabold text-ink/70">
        {label}
      </label>
      <input
        id={id}
        type="password"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete={autoComplete}
        autoCapitalize="off"
        spellCheck={false}
        maxLength={PIN_LENGTH}
        value={value}
        disabled={disabled}
        autoFocus={autoFocus}
        aria-invalid={invalid || undefined}
        aria-describedby={hintId}
        onChange={(event) =>
          onChange(
            event.currentTarget.value.replace(/\D/g, '').slice(0, PIN_LENGTH),
          )
        }
        className={`mt-2 w-full rounded-blob border-2 bg-white px-4 py-3 text-center text-3xl font-black tracking-[0.5em] text-ink outline-none transition focus:ring-4 disabled:opacity-50 ${
          invalid
            ? 'border-coral focus:border-coral focus:ring-coral/20'
            : 'border-ink/10 focus:border-grape focus:ring-grape/20'
        }`}
      />
      {hint && (
        <p id={hintId} className="mt-1 text-xs font-semibold text-ink/70">
          {hint}
        </p>
      )}
    </div>
  )
}
