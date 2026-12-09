import { useState, type FormEvent } from 'react'
import { AVATARS, type AvatarId } from '../data/avatars'
import { es } from '../i18n/es'
import { isValidPin } from '../lib/pin'
import { useAppStore } from '../stores/app'
import Avatar from './Avatar'
import Logo from './Logo'
import PinInput from './PinInput'

type Step = 'pin' | 'child'
type PinError = 'length' | 'mismatch' | null

const primaryButton =
  'w-full rounded-pill bg-grape px-6 py-3 text-lg font-extrabold text-white shadow-cartoon transition-transform hover:bg-grape-deep active:scale-[0.98] disabled:cursor-wait disabled:opacity-60'

const secondaryButton =
  'rounded-pill bg-cream px-4 py-2 text-sm font-extrabold text-ink/70 transition-colors hover:bg-sun/40'

export default function OnboardingFlow() {
  const completeOnboarding = useAppStore((state) => state.completeOnboarding)

  const [step, setStep] = useState<Step>('pin')
  const [pin, setPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [pinError, setPinError] = useState<PinError>(null)

  const [name, setName] = useState('')
  const [avatarId, setAvatarId] = useState<AvatarId>(AVATARS[0].id)
  const [nameError, setNameError] = useState(false)

  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState(false)

  const handlePinSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!isValidPin(pin)) {
      setPinError('length')
      return
    }

    if (pin !== confirmPin) {
      setPinError('mismatch')
      return
    }

    setPinError(null)
    setStep('child')
  }

  const handleChildSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const trimmedName = name.trim()
    if (!trimmedName) {
      setNameError(true)
      return
    }

    setNameError(false)
    setSubmitError(false)
    setSaving(true)

    try {
      await completeOnboarding({ pin, name: trimmedName, avatarId })
    } catch {
      setSaving(false)
      setSubmitError(true)
    }
  }

  const pinErrorMessage =
    pinError === 'length'
      ? es.pinErrorLength
      : pinError === 'mismatch'
        ? es.pinErrorMismatch
        : null

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-cream px-4 py-8 text-ink">
      <div className="w-full max-w-xl">
        <div className="flex items-center justify-center gap-3">
          <Logo className="size-14" />
          <div className="leading-tight">
            <h1 className="text-3xl font-black tracking-tight">{es.appName}</h1>
            <p className="text-sm font-semibold text-ink/70">{es.tagline}</p>
          </div>
        </div>

        <section className="mt-6 rounded-card bg-white p-6 shadow-cartoon sm:p-8">
          <span className="inline-block rounded-pill bg-grape/10 px-3 py-1 text-xs font-black tracking-wide text-grape uppercase">
            {step === 'pin' ? es.onboardingStepPin : es.onboardingStepChild}
          </span>

          {step === 'pin' ? (
            <>
              <h2 className="mt-3 text-3xl font-black text-grape">
                {es.onboardingPinTitle}
              </h2>
              <p className="mt-2 font-semibold text-ink/70">
                {es.onboardingPinIntro}
              </p>

              <form className="mt-6 grid gap-5" onSubmit={handlePinSubmit}>
                <PinInput
                  id="onboarding-pin"
                  label={es.pinLabel}
                  value={pin}
                  onChange={(value) => {
                    setPin(value)
                    setPinError(null)
                  }}
                  autoComplete="new-password"
                  autoFocus
                  hint={es.pinHelp}
                  invalid={pinError !== null}
                />
                <PinInput
                  id="onboarding-pin-confirm"
                  label={es.pinConfirmLabel}
                  value={confirmPin}
                  onChange={(value) => {
                    setConfirmPin(value)
                    setPinError(null)
                  }}
                  autoComplete="new-password"
                  invalid={pinError !== null}
                />

                {pinErrorMessage && (
                  <p className="text-sm font-bold text-coral-deep" role="alert">
                    {pinErrorMessage}
                  </p>
                )}

                <button type="submit" className={primaryButton}>
                  {es.onboardingContinue}
                </button>
              </form>

              <p className="mt-4 text-center text-xs font-semibold text-ink/70">
                {es.onboardingSecurityNote}
              </p>
            </>
          ) : (
            <>
              <h2 className="mt-3 text-3xl font-black text-grape">
                {es.onboardingChildTitle}
              </h2>
              <p className="mt-2 font-semibold text-ink/70">
                {es.onboardingChildIntro}
              </p>

              <form className="mt-6 grid gap-5" onSubmit={handleChildSubmit}>
                <div>
                  <label
                    htmlFor="child-name"
                    className="text-sm font-extrabold text-ink/70"
                  >
                    {es.childNameLabel}
                  </label>
                  <input
                    id="child-name"
                    type="text"
                    value={name}
                    disabled={saving}
                    autoComplete="off"
                    maxLength={24}
                    placeholder={es.childNamePlaceholder}
                    aria-invalid={nameError || undefined}
                    aria-describedby={nameError ? 'child-name-error' : undefined}
                    onChange={(event) => {
                      setName(event.currentTarget.value)
                      setNameError(false)
                    }}
                    className={`mt-2 w-full rounded-blob border-2 bg-white px-4 py-3 text-lg font-bold text-ink outline-none transition placeholder:font-semibold placeholder:text-ink/70 focus:ring-4 disabled:opacity-50 ${
                      nameError
                        ? 'border-coral focus:border-coral focus:ring-coral/20'
                        : 'border-ink/10 focus:border-grape focus:ring-grape/20'
                    }`}
                  />
                  {nameError && (
                    <p
                      id="child-name-error"
                      className="mt-1 text-sm font-bold text-coral-deep"
                      role="alert"
                    >
                      {es.childNameError}
                    </p>
                  )}
                </div>

                <fieldset disabled={saving}>
                  <legend className="text-sm font-extrabold text-ink/70">
                    {es.avatarPickerLabel}
                  </legend>
                  <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
                    {AVATARS.map((avatar) => {
                      const selected = avatar.id === avatarId
                      return (
                        <button
                          key={avatar.id}
                          type="button"
                          aria-pressed={selected}
                          aria-label={es.avatarNames[avatar.id]}
                          onClick={() => setAvatarId(avatar.id)}
                          className={`rounded-blob border-4 p-1 transition-transform active:scale-95 ${
                            selected
                              ? 'border-grape bg-grape/10'
                              : 'border-transparent hover:bg-cream'
                          }`}
                        >
                          <Avatar
                            avatarId={avatar.id}
                            className="size-14 sm:size-16"
                            decorative
                          />
                          <span className="mt-1 block text-[0.65rem] font-extrabold text-ink/70">
                            {es.avatarNames[avatar.id]}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </fieldset>

                {submitError && (
                  <p className="text-sm font-bold text-coral-deep" role="alert">
                    {es.onboardingError}
                  </p>
                )}

                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <button
                    type="button"
                    className={secondaryButton}
                    disabled={saving}
                    onClick={() => setStep('pin')}
                  >
                    {es.onboardingBack}
                  </button>
                  <button
                    type="submit"
                    className={`${primaryButton} sm:w-auto`}
                    disabled={saving}
                  >
                    {saving ? es.onboardingSaving : es.onboardingStart}
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
