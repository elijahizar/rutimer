import { useEffect, useState } from 'react'
import { es } from '../i18n/es'
import { useAppStore } from '../stores/app'
import Avatar from './Avatar'

interface VolumeRowProps {
  label: string
  value: number
  disabled: boolean
  onChange: (value: number) => void
}

function VolumeRow({ label, value, disabled, onChange }: VolumeRowProps) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-sm font-bold text-ink/70">
        {label}
        <span className="tabular-nums text-ink/50">{Math.round(value * 100)}%</span>
      </span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
        className="mt-2 w-full cursor-pointer accent-grape disabled:cursor-not-allowed disabled:opacity-40"
      />
    </label>
  )
}

export default function ParentMode() {
  const settings = useAppStore((state) => state.settings)
  const children = useAppStore((state) => state.children)
  const status = useAppStore((state) => state.status)
  const savedAt = useAppStore((state) => state.savedAt)
  const setVolume = useAppStore((state) => state.setVolume)
  const [showSaved, setShowSaved] = useState(false)

  useEffect(() => {
    if (savedAt === null) return
    setShowSaved(true)
    const timer = setTimeout(() => setShowSaved(false), 2000)
    return () => clearTimeout(timer)
  }, [savedAt])

  const ready = status === 'ready' && settings !== null
  const child =
    children.find((profile) => profile.id === settings?.lastChildId) ??
    children[0]

  return (
    <section className="rounded-card bg-white p-6 shadow-cartoon sm:p-8">
      <h2 className="text-3xl font-black text-grape">{es.parentTitle}</h2>
      <p className="mt-2 max-w-prose font-semibold text-ink/70">
        {es.parentIntro}
      </p>

      {child && (
        <div className="mt-6 flex items-center gap-4 rounded-blob bg-cream p-4">
          <Avatar avatarId={child.avatarId} className="size-16 shrink-0" />
          <div>
            <h3 className="text-lg font-extrabold">{es.parentProfileTitle}</h3>
            <p className="text-xl font-black text-grape">{child.name}</p>
            <p className="mt-1 text-xs font-semibold text-ink/55">
              {es.parentProfileHint}
            </p>
          </div>
        </div>
      )}

      <div className="mt-6 rounded-blob bg-cream p-5">
        <h3 className="text-lg font-extrabold">{es.audioCardTitle}</h3>

        <div className="mt-4 grid gap-5">
          <VolumeRow
            label={es.volumeSfxLabel}
            value={settings?.volumes.sfx ?? 0.8}
            disabled={!ready}
            onChange={(value) => void setVolume('sfx', value)}
          />
          <VolumeRow
            label={es.volumeVoiceLabel}
            value={settings?.volumes.voice ?? 0.9}
            disabled={!ready}
            onChange={(value) => void setVolume('voice', value)}
          />
        </div>

        <div className="mt-4 min-h-6" aria-live="polite">
          {status === 'error' && (
            <p className="text-sm font-bold text-coral">{es.loadError}</p>
          )}
          {showSaved && (
            <p className="animate-pop text-sm font-bold text-mint">{es.saved}</p>
          )}
        </div>
      </div>
    </section>
  )
}
