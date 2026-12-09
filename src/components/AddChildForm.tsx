import { useState, type FormEvent } from 'react'
import { AVATARS, type AvatarId } from '../data/avatars'
import { es } from '../i18n/es'
import { useAppStore } from '../stores/app'
import Avatar from './Avatar'

/**
 * Alta de un perfil de niño más (issue #8): el selector de perfiles del
 * Modo Niño necesita que la familia pueda tener varios niños. Vive tras
 * el gate del Modo Padre; mismo patrón de avatar que el onboarding.
 */
export default function AddChildForm() {
  const addChild = useAppStore((state) => state.addChild)

  const [name, setName] = useState('')
  const [avatarId, setAvatarId] = useState<AvatarId>(AVATARS[0].id)
  const [nameError, setNameError] = useState(false)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const trimmedName = name.trim()
    if (!trimmedName) {
      setNameError(true)
      return
    }

    setNameError(false)
    void addChild({ name: trimmedName, avatarId })
    setName('')
  }

  return (
    <details className="mt-4 rounded-blob bg-white p-4 shadow-cartoon">
      <summary className="cursor-pointer font-extrabold text-grape">
        {es.addChildTitle}
      </summary>
      <p className="mt-1 text-xs font-semibold text-ink/70">
        {es.addChildIntro}
      </p>

      <form className="mt-3 grid gap-4" onSubmit={handleSubmit}>
        <div>
          <label
            htmlFor="new-child-name"
            className="text-sm font-extrabold text-ink/70"
          >
            {es.childNameLabel}
          </label>
          <input
            id="new-child-name"
            type="text"
            value={name}
            autoComplete="off"
            maxLength={24}
            placeholder={es.childNamePlaceholder}
            aria-invalid={nameError || undefined}
            aria-describedby={nameError ? 'new-child-name-error' : undefined}
            onChange={(event) => {
              setName(event.currentTarget.value)
              setNameError(false)
            }}
            className={`mt-2 w-full rounded-blob border-2 bg-white px-4 py-3 text-lg font-bold text-ink outline-none transition placeholder:font-semibold placeholder:text-ink/70 focus:ring-4 ${
              nameError
                ? 'border-coral focus:border-coral focus:ring-coral/20'
                : 'border-ink/10 focus:border-grape focus:ring-grape/20'
            }`}
          />
          {nameError && (
            <p
              id="new-child-name-error"
              className="mt-1 text-sm font-bold text-coral-deep"
              role="alert"
            >
              {es.childNameError}
            </p>
          )}
        </div>

        <fieldset>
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

        <button
          type="submit"
          className="w-full rounded-pill bg-grape px-6 py-3 text-lg font-extrabold text-white shadow-cartoon transition-transform hover:bg-grape-deep active:scale-[0.98] sm:w-auto"
        >
          {es.addChildSubmit}
        </button>
      </form>
    </details>
  )
}
