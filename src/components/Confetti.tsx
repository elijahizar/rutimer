import { useMemo } from 'react'

const COLORS = ['bg-mint', 'bg-sun', 'bg-coral', 'bg-sky', 'bg-grape', 'bg-star']

/**
 * Ráfaga de confeti de la celebración de la meta (PRD US-4): piezas
 * pequeñas que caen con retardos variados; decorativa y efímera.
 */
export default function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 18 }, (_, index) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.4,
        duration: 1.4 + Math.random() * 0.9,
        color: COLORS[index % COLORS.length],
      })),
    [],
  )

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {pieces.map((piece, index) => (
        <span
          key={index}
          className={`absolute top-0 size-2.5 rounded-[2px] animate-confetti-fall ${piece.color}`}
          style={{
            left: `${piece.left}%`,
            animationDelay: `${piece.delay}s`,
            animationDuration: `${piece.duration}s`,
          }}
        />
      ))}
    </div>
  )
}
