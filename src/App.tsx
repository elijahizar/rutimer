import { useEffect, useState } from 'react'
import ChildMode from './components/ChildMode'
import Logo from './components/Logo'
import ModeButton from './components/ModeButton'
import ParentMode from './components/ParentMode'
import { es } from './i18n/es'
import { useSettingsStore } from './stores/settings'

type Mode = 'parent' | 'child'

export default function App() {
  const [mode, setMode] = useState<Mode>('parent')
  const initSettings = useSettingsStore((s) => s.init)

  useEffect(() => {
    void initSettings()
  }, [initSettings])

  return (
    <div className="flex min-h-dvh flex-col bg-cream text-ink">
      <header className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-3 px-4 pt-5 sm:px-6">
        <div className="flex items-center gap-3">
          <Logo className="size-11" />
          <div className="leading-tight">
            <h1 className="text-2xl font-black tracking-tight">{es.appName}</h1>
            <p className="text-sm font-semibold text-ink/60">{es.tagline}</p>
          </div>
        </div>

        <nav className="flex gap-2" aria-label={es.navModes}>
          <ModeButton active={mode === 'parent'} onClick={() => setMode('parent')}>
            {es.modeParent}
          </ModeButton>
          <ModeButton active={mode === 'child'} onClick={() => setMode('child')}>
            {es.modeChild}
          </ModeButton>
        </nav>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 items-center px-4 py-8 sm:px-6">
        <div key={mode} className="w-full animate-pop">
          {mode === 'parent' ? <ParentMode /> : <ChildMode />}
        </div>
      </main>
    </div>
  )
}
