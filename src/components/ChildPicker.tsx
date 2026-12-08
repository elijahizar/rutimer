import { es } from '../i18n/es'
import type { Child } from '../types'
import Avatar from './Avatar'

interface ChildPickerProps {
  /** Solo los niños con rutina activa en la ventana actual (US-7). */
  children: Child[]
  onSelect: (childId: string) => void
}

/**
 * Selector de perfiles del Modo Niño: avatares grandes con nombre, para
 * que el niño reconozca el suyo sin saber leer. La selección se recuerda
 * durante la ventana (`Settings.lastChildId`).
 */
export default function ChildPicker({ children, onSelect }: ChildPickerProps) {
  return (
    <section className="rounded-card bg-white p-6 text-center shadow-cartoon sm:p-10">
      <h2 className="text-3xl font-black text-grape">{es.childPickerTitle}</h2>
      <p className="mt-2 font-semibold text-ink/70">{es.childPickerHint}</p>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {children.map((child) => (
          <button
            key={child.id}
            type="button"
            aria-label={es.childPickProfile(child.name)}
            onClick={() => onSelect(child.id)}
            className="rounded-card border-4 border-transparent bg-cream p-4 transition-transform hover:-translate-y-1 hover:border-grape/40 active:scale-95"
          >
            <Avatar avatarId={child.avatarId} className="mx-auto size-24" />
            <span className="mt-2 block text-xl font-black text-ink">
              {child.name}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
