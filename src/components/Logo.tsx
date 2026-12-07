interface LogoProps {
  className?: string
}

/** Logo cartoon de Rutimer: reloj despertador apuntando a las 7:00. */
export default function Logo({ className = '' }: LogoProps) {
  return (
    <svg
      viewBox="0 0 512 512"
      className={className}
      role="img"
      aria-label="Rutimer"
    >
      <rect width="512" height="512" rx="120" fill="#7C5CFF" />
      <circle cx="152" cy="150" r="40" fill="#FFC53D" />
      <circle cx="360" cy="150" r="40" fill="#FFC53D" />
      <g stroke="#5A3FD8" strokeWidth="26" strokeLinecap="round">
        <line x1="190" y1="392" x2="162" y2="440" />
        <line x1="322" y1="392" x2="350" y2="440" />
      </g>
      <circle cx="256" cy="272" r="120" fill="#FFF6E9" />
      <circle
        cx="256"
        cy="272"
        r="120"
        fill="none"
        stroke="#5A3FD8"
        strokeWidth="16"
      />
      <line
        x1="256"
        y1="272"
        x2="256"
        y2="208"
        stroke="#33254E"
        strokeWidth="14"
        strokeLinecap="round"
      />
      <line
        x1="256"
        y1="272"
        x2="233"
        y2="312"
        stroke="#33254E"
        strokeWidth="14"
        strokeLinecap="round"
      />
      <circle cx="256" cy="272" r="13" fill="#FF6B6B" />
      <path
        d="M404 118c4 18 18 32 36 36-18 4-32 18-36 36-4-18-18-32-36-36 18-4 32-18 36-36z"
        fill="#FFD84D"
      />
    </svg>
  )
}
