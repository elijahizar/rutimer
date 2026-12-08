import type { ReactNode } from 'react'
import {
  getAvatar,
  type Avatar as AvatarSpec,
  type AvatarEar,
} from '../data/avatars'
import { es } from '../i18n/es'

interface AvatarProps {
  avatarId: string
  className?: string
  decorative?: boolean
}

const INK = 'var(--color-ink)'
const CORAL = 'var(--color-coral)'

function Ears({ spec }: { spec: AvatarSpec }) {
  const stroke = {
    stroke: spec.accent,
    strokeWidth: 2.5,
    strokeLinejoin: 'round' as const,
  }

  const shapes: Record<AvatarEar, ReactNode> = {
    round: (
      <>
        <circle cx="26" cy="36" r="12" fill={spec.face} {...stroke} />
        <circle cx="74" cy="36" r="12" fill={spec.face} {...stroke} />
      </>
    ),
    pointy: (
      <>
        <path d="M25 48 L17 16 L44 29 Z" fill={spec.face} {...stroke} />
        <path d="M75 48 L83 16 L56 29 Z" fill={spec.face} {...stroke} />
      </>
    ),
    long: (
      <>
        <ellipse
          cx="31"
          cy="26"
          rx="8"
          ry="22"
          fill={spec.face}
          transform="rotate(-12 31 26)"
          {...stroke}
        />
        <ellipse
          cx="69"
          cy="26"
          rx="8"
          ry="22"
          fill={spec.face}
          transform="rotate(12 69 26)"
          {...stroke}
        />
      </>
    ),
    antenna: (
      <>
        <path
          d="M36 34 Q32 22 30 14"
          fill="none"
          stroke={spec.accent}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M64 34 Q68 22 70 14"
          fill="none"
          stroke={spec.accent}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="30" cy="12" r="5" fill={spec.face} {...stroke} />
        <circle cx="70" cy="12" r="5" fill={spec.face} {...stroke} />
      </>
    ),
    horn: (
      <>
        <path d="M36 38 L41 12 L47 34 Z" fill={spec.face} {...stroke} />
        <path d="M64 38 L59 12 L53 34 Z" fill={spec.face} {...stroke} />
      </>
    ),
    fin: (
      <>
        <path d="M24 58 L6 42 L22 37 Z" fill={spec.face} {...stroke} />
        <path d="M76 58 L94 42 L78 37 Z" fill={spec.face} {...stroke} />
      </>
    ),
    tuft: (
      <path
        d="M35 33 C33 20 42 15 46 27 C45 12 56 11 56 25 C61 13 69 20 66 33"
        fill="none"
        stroke={spec.accent}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
    none: null,
  }

  return shapes[spec.ear]
}

function FaceMark({ spec }: { spec: AvatarSpec }) {
  if (spec.mark === 'star') {
    return (
      <path
        d="M50 33 l2.1 5 5.4.5 -4.1 3.6 1.3 5.3 -4.7-2.8 -4.7 2.8 1.3-5.3 -4.1-3.6 5.4-.5z"
        fill={spec.accent}
      />
    )
  }

  if (spec.mark === 'spots') {
    return (
      <g fill={spec.accent} opacity="0.35">
        <circle cx="34" cy="39" r="3" />
        <circle cx="66" cy="39" r="3" />
        <circle cx="50" cy="32" r="2.5" />
      </g>
    )
  }

  if (spec.mark === 'heart') {
    return (
      <path
        d="M50 41 C47 36 40 38 41 43 C42 47 50 52 50 52 C50 52 58 47 59 43 C60 38 53 36 50 41Z"
        fill={spec.accent}
        opacity="0.85"
      />
    )
  }

  if (spec.mark === 'blush') {
    return (
      <g fill={CORAL} opacity="0.45">
        <circle cx="31" cy="63" r="5" />
        <circle cx="69" cy="63" r="5" />
      </g>
    )
  }

  return null
}

function Mouth({ spec }: { spec: AvatarSpec }) {
  if (spec.mouth === 'smile') {
    return (
      <path
        d="M41 66 Q50 75 59 66"
        fill="none"
        stroke={INK}
        strokeWidth="3"
        strokeLinecap="round"
      />
    )
  }

  return (
    <>
      <path d="M42 65 Q50 80 58 65 Z" fill={INK} />
      {spec.mouth === 'tongue' && (
        <path d="M46 72 Q50 79 54 72 Z" fill={CORAL} />
      )}
    </>
  )
}

function Glasses({ spec }: { spec: AvatarSpec }) {
  return (
    <g fill="none" stroke={spec.accent} strokeWidth="2">
      <circle cx="41" cy="52" r="10" />
      <circle cx="59" cy="52" r="10" />
      <path d="M51 52 H49" />
      <path d="M31 50 L23 47" />
      <path d="M69 50 L77 47" />
    </g>
  )
}

export default function Avatar({
  avatarId,
  className,
  decorative = false,
}: AvatarProps) {
  const avatar = getAvatar(avatarId)
  const label = es.avatarNames[avatar.id]

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : label}
      focusable="false"
    >
      <circle cx="50" cy="50" r="48" fill={avatar.bg} />
      <Ears spec={avatar} />
      <ellipse
        cx="50"
        cy="55"
        rx="30"
        ry="28"
        fill={avatar.face}
        stroke={avatar.accent}
        strokeWidth="2.5"
      />

      <FaceMark spec={avatar} />

      <g>
        <circle
          cx="41"
          cy="52"
          r="7.5"
          fill="#ffffff"
          stroke={INK}
          strokeWidth="1.8"
        />
        <circle cx="41" cy="53" r="3.4" fill={INK} />
        <circle cx="59" cy="52" r="7.5" fill="#ffffff" stroke={INK} strokeWidth="1.8" />
        <circle cx="59" cy="53" r="3.4" fill={INK} />
        <circle cx="42.3" cy="51.4" r="1.1" fill="#ffffff" />
        <circle cx="60.3" cy="51.4" r="1.1" fill="#ffffff" />
      </g>

      <Mouth spec={avatar} />
      {avatar.mark === 'glasses' && <Glasses spec={avatar} />}
    </svg>
  )
}
