import type { ReactNode } from 'react'

interface ModeButtonProps {
  active: boolean
  onClick: () => void
  children: ReactNode
}

export default function ModeButton({
  active,
  onClick,
  children,
}: ModeButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-pill px-4 py-2 text-sm font-extrabold transition-transform active:scale-95 ${
        active
          ? 'bg-grape text-white shadow-cartoon'
          : 'bg-white text-ink/70 hover:bg-sun/40'
      }`}
    >
      {children}
    </button>
  )
}
