import {
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react'

interface ModalProps {
  /** id del título que etiqueta el diálogo. */
  labelledBy: string
  /** Cierre por Escape o por el botón de cancelar del contenido. */
  onCancel: () => void
  children: ReactNode
}

/**
 * Diálogo modal sobre `<dialog>` nativo. `showModal()` aporta focus trap,
 * cierre con Escape y fondo inert; aquí se añade el bloqueo del scroll del
 * body y la restauración del foco al control que abrió el diálogo.
 */
export default function Modal({ labelledBy, onCancel, children }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const opener =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    if (!dialog.open) dialog.showModal()

    return () => {
      document.body.style.overflow = previousOverflow
      if (dialog.open) dialog.close()
      opener?.focus()
    }
  }, [])

  // `showModal()` deja el fondo inert, pero Tab puede escapar al chrome del
  // navegador; aquí se cierra el ciclo sobre los controles del diálogo.
  const trapFocus = (event: ReactKeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== 'Tab') return
    const dialog = dialogRef.current
    if (!dialog) return
    const focusables = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => element.getClientRects().length > 0)
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    if (!first || !last) return

    const active = document.activeElement
    if (event.shiftKey) {
      if (active === first || !dialog.contains(active)) {
        event.preventDefault()
        last.focus()
      }
    } else if (active === last || !dialog.contains(active)) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      onKeyDown={trapFocus}
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-card border-0 bg-white p-6 text-ink shadow-cartoon [&::backdrop]:bg-ink/40 [&::backdrop]:backdrop-blur-sm"
    >
      {children}
    </dialog>
  )
}
