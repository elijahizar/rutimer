import type { ReactNode } from 'react'

/**
 * Biblioteca de iconos de tarea: 28 SVG lineales propios (viewBox 24×24),
 * trazo `currentColor`, sin emoji ni recursos externos.
 */

interface TaskIconProps {
  iconId: string
  className?: string
}

const strokeProps = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

const ICONS: Record<string, ReactNode> = {
  'wake-up-sun': (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5 5l1.8 1.8M17.2 17.2 19 19M19 5l-1.8 1.8M6.8 17.2 5 19" />
    </>
  ),
  'face-wash': (
    <>
      <path d="M12 3.5C8.8 7.3 6.5 9.9 6.5 13a5.5 5.5 0 0 0 11 0c0-3.1-2.3-5.7-5.5-9.5Z" />
      <path d="M9.5 13.5a2.6 2.6 0 0 0 2 2.4" />
    </>
  ),
  comb: (
    <>
      <path d="M4.5 5.5h15" />
      <path d="M7.5 5.5v4M11 5.5v5.5M14.5 5.5v4M18 5.5v5.5" />
    </>
  ),
  shirt: (
    <path d="M8.5 4 5 6l1.8 4L9 9v11h6V9l2.2 1L19 6l-3.5-2a3.5 3.5 0 0 1-7 0Z" />
  ),
  'breakfast-bowl': (
    <>
      <path d="M4 12.5h16" />
      <path d="M4 12.5a8 8 0 0 0 16 0" />
      <path d="M9.5 8.5c0-1 .8-1 .8-2s-.8-1-.8-2M13.5 8.5c0-1 .8-1 .8-2s-.8-1-.8-2" />
    </>
  ),
  toothbrush: (
    <>
      <path d="M2.5 12H12" />
      <path d="M12 9.5h3.5v5H12Z" />
      <path d="M15.5 10.5h2M15.5 12h2M15.5 13.5h2" />
    </>
  ),
  shoe: (
    <>
      <path d="M5 20v-7a2 2 0 0 1 2-2h2.5l7.5 5h1a2 2 0 0 1 2 2v2" />
      <path d="M3.5 20h17" />
    </>
  ),
  backpack: (
    <>
      <rect x="6.5" y="9" width="11" height="12" rx="2.5" />
      <path d="M10 9V7a2 2 0 0 1 4 0v2" />
      <path d="M9.5 21v-4.5a1.5 1.5 0 0 1 1.5-1.5h2a1.5 1.5 0 0 1 1.5 1.5V21" />
    </>
  ),
  'door-exit': (
    <>
      <rect x="4" y="3" width="9.5" height="18" rx="1" />
      <path d="M11.5 12h.01" />
      <path d="M14 12h7M18.2 9l2.8 3-2.8 3" />
    </>
  ),
  toilet: (
    <>
      <rect x="8" y="2.5" width="8" height="5.5" rx="1" />
      <path d="M9 8c.5 5-1 7-3.5 9h13c-2.5-2-4-4-3.5-9" />
      <path d="M5.5 17h13" />
    </>
  ),
  bed: (
    <>
      <path d="M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6" />
      <path d="M3 18h18" />
      <path d="M4.5 21v-3M19.5 21v-3" />
      <path d="M6 10V8.5A1.5 1.5 0 0 1 7.5 7h2A1.5 1.5 0 0 1 11 8.5V10" />
    </>
  ),
  toys: (
    <>
      <rect x="4" y="13" width="7" height="7" rx="1" />
      <rect x="13" y="13" width="7" height="7" rx="1" />
      <circle cx="12" cy="6.5" r="3.5" />
    </>
  ),
  snack: (
    <>
      <path d="M12 8.5C10.2 5.7 3.5 6.5 3.5 12S8 20 12 19.5C16 20 20.5 16.5 20.5 12S13.8 5.7 12 8.5Z" />
      <path d="M12 8.5V5" />
      <path d="M12 5c.7-1.7 2.4-2 3.4-1.2" />
    </>
  ),
  pencil: (
    <>
      <path d="M4 20l1.2-4.5L16.5 4.2a1.8 1.8 0 0 1 2.6 0l.7.7a1.8 1.8 0 0 1 0 2.6L8.5 18.8 4 20Z" />
      <path d="M15 5.5l3 3" />
    </>
  ),
  book: (
    <>
      <path d="M12 6C10 4.2 7.2 3.8 4 3.8V19c3.2 0 6 .4 8 2.2 2-1.8 4.8-2.2 8-2.2V3.8C16.8 3.8 14 4.2 12 6Z" />
      <path d="M12 6v15.2" />
    </>
  ),
  bath: (
    <>
      <path d="M4 11h16v3a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Z" />
      <path d="M6 19v2M18 19v2" />
      <path d="M7 8V6.5A1.5 1.5 0 0 1 8.5 5h1" />
      <path d="M17 5h.01" />
    </>
  ),
  pajamas: (
    <>
      <path d="M9 4 5.5 6l1.7 3.8L9 9v11h6V9l1.8.8L18.5 6 15 4a3 3 0 0 1-6 0Z" />
      <path d="M12 9v11" />
      <path d="M12 12.5h.01M12 16h.01" />
    </>
  ),
  dinner: (
    <>
      <path d="M7 3v4a2 2 0 0 0 2 2 2 2 0 0 0 2-2V3M9 3v18" />
      <path d="M17 21V4c-1.6 2.2-1.6 6.4 0 8.5" />
    </>
  ),
  'table-set': (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
    </>
  ),
  'pet-bowl': (
    <>
      <path d="M5 13.5h14" />
      <path d="M5 13.5a7 7 0 0 0 14 0" />
      <path d="M12 9.8c-.8-1.6-3.6-1.4-3.6.6 0 1.7 2 3 3.6 3.9 1.6-.9 3.6-2.2 3.6-3.9 0-2-2.8-2.2-3.6-.6Z" />
    </>
  ),
  laundry: (
    <>
      <path d="M5 8h14l-1.6 12.5H6.6Z" />
      <path d="M4 8c1.8-2.2 3.6-2.2 5.4 0s3.6 2.2 5.3 0 3.6-2.2 5.3 0" />
    </>
  ),
  coat: (
    <>
      <path d="M12 8.5 4 18.8a1.3 1.3 0 0 0 1 2.2h14a1.3 1.3 0 0 0 1-2.2L12 8.5Z" />
      <path d="M12 8.5c0-1.4 1-1.6 1-3a2 2 0 0 0-4 0" />
    </>
  ),
  'water-glass': (
    <>
      <path d="M6.5 3h11L16 21H8Z" />
      <path d="M7.8 12h8.4" />
    </>
  ),
  ball: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3.2 10c3 2.6 14.6 2.6 17.6 0" />
      <path d="M3.2 14c3-2.6 14.6-2.6 17.6 0" />
      <path d="M12 3c-2.4 3-2.4 15 0 18" />
    </>
  ),
  plant: (
    <>
      <path d="M6.5 14h11l-1.6 7H8.1Z" />
      <path d="M5.5 14h13" />
      <path d="M12 14v-3.5" />
      <path d="M12 10.5C12 7.5 9.8 6 7.2 6.4c-.3 2.7 1.7 4.1 4.8 4.1Z" />
      <path d="M12 8.5c0-2.5 1.8-3.6 4-3.2.3 2.2-1.4 3.2-4 3.2Z" />
    </>
  ),
  'lights-off': (
    <>
      <path d="M12 3a6.5 6.5 0 0 0-4 11.6c.8.6 1 1.4 1 2.4h6c0-1 .2-1.8 1-2.4A6.5 6.5 0 0 0 12 3Z" />
      <path d="M9.5 19.5h5M10.5 21.5h3" />
      <path d="M4 4l16 16" />
    </>
  ),
  storytelling: (
    <>
      <path d="M12 7C10.2 5.5 7.8 5.1 5 5.1v12.4c2.8 0 5.2.4 7 1.9 1.8-1.5 4.2-1.9 7-1.9V5.1c-2.8 0-5.2.4-7 1.9Z" />
      <path d="M12 7v12.3" />
      <path d="M18.5 1.5l.8 1.9 2 .3-1.5 1.4.4 2-1.7-1-1.7 1 .4-2-1.5-1.4 2-.3Z" />
    </>
  ),
  moon: (
    <>
      <path d="M20 13.5A8 8 0 1 1 10.5 4 6.5 6.5 0 0 0 20 13.5Z" />
      <path d="M17 4.5l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6Z" />
      <path d="M20 9h.01M15.5 8.5h.01" />
    </>
  ),
}

const FALLBACK_ICON: ReactNode = (
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.8 9.5a2.2 2.2 0 1 1 3 2.1c-.7.3-1.3.8-1.3 1.6v.3" />
    <path d="M11.5 16.5h.01" />
  </>
)

/** Siempre decorativo: en la UI el icono acompaña al nombre de la tarea. */
export default function TaskIcon({ iconId, className }: TaskIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <g {...strokeProps}>{ICONS[iconId] ?? FALLBACK_ICON}</g>
    </svg>
  )
}
