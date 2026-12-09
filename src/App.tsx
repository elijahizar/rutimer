import { useEffect, useState } from 'react'
import ChildMode from './components/ChildMode'
import Logo from './components/Logo'
import ModeButton from './components/ModeButton'
import OnboardingFlow from './components/OnboardingFlow'
import ParentGate from './components/ParentGate'
import ParentMode from './components/ParentMode'
import { es } from './i18n/es'
import { useAppStore, type AppMode } from './stores/app'

function BootScreen() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-cream text-ink">
      <Logo className="size-16 animate-float" />
      <p className="font-bold text-ink/70">{es.bootLoading}</p>
    </div>
  )
}

function ErrorScreen() {
  const init = useAppStore((state) => state.init)

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-cream px-4 text-center text-ink">
      <Logo className="size-16" />
      <p className="font-bold text-ink/70">{es.bootError}</p>
      <button
        type="button"
        onClick={() => void init()}
        className="rounded-pill bg-grape px-6 py-3 font-extrabold text-white shadow-cartoon transition-transform active:scale-95"
      >
        {es.retry}
      </button>
    </div>
  )
}

function AppShell() {
  const mode = useAppStore((state) => state.mode)
  const parentUnlocked = useAppStore((state) => state.parentUnlocked)
  const selectMode = useAppStore((state) => state.selectMode)
  const [gateOpen, setGateOpen] = useState(false)

  const handleMode = (next: AppMode) => {
    if (next === 'parent' && !parentUnlocked) {
      setGateOpen(true)
      return
    }
    selectMode(next)
  }

  return (
    <div className="flex min-h-dvh flex-col bg-cream text-ink">
      <header className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-3 px-4 pt-5 sm:px-6">
        <div className="flex items-center gap-3">
          <Logo className="size-11" />
          <div className="leading-tight">
            <h1 className="text-2xl font-black tracking-tight">{es.appName}</h1>
            <p className="text-sm font-semibold text-ink/70">{es.tagline}</p>
          </div>
        </div>

        <nav className="flex gap-2" aria-label={es.navModes}>
          <ModeButton
            active={mode === 'parent'}
            onClick={() => handleMode('parent')}
          >
            {es.modeParent}
          </ModeButton>
          <ModeButton
            active={mode === 'child'}
            onClick={() => handleMode('child')}
          >
            {es.modeChild}
          </ModeButton>
        </nav>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 items-center px-4 py-8 sm:px-6">
        <div key={mode} className="w-full animate-pop">
          {mode === 'parent' ? <ParentMode /> : <ChildMode />}
        </div>
      </main>

      {gateOpen && (
        <ParentGate
          onCancel={() => setGateOpen(false)}
          onUnlocked={() => setGateOpen(false)}
        />
      )}
    </div>
  )
}

export default function App() {
  const status = useAppStore((state) => state.status)
  const init = useAppStore((state) => state.init)

  useEffect(() => {
    void init()
  }, [init])

  if (status === 'loading') return <BootScreen />
  if (status === 'error') return <ErrorScreen />
  if (status === 'onboarding') return <OnboardingFlow />

  return <AppShell />
}
