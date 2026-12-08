/**
 * Biblioteca de 12 avatares propios dibujados como SVG inline.
 * Los colores reutilizan los tokens del tema; aquí solo se combinan.
 */

export type AvatarEar =
  | 'round'
  | 'pointy'
  | 'long'
  | 'antenna'
  | 'horn'
  | 'fin'
  | 'tuft'
  | 'none'

export type AvatarMark = 'star' | 'spots' | 'heart' | 'glasses' | 'blush' | 'none'

export type AvatarMouth = 'smile' | 'open' | 'tongue'

export interface AvatarSpec {
  id: string
  bg: string
  face: string
  accent: string
  ear: AvatarEar
  mark: AvatarMark
  mouth: AvatarMouth
}

export const AVATARS = [
  {
    id: 'sol',
    bg: 'var(--color-sun)',
    face: 'var(--color-cream)',
    accent: 'var(--color-grape-deep)',
    ear: 'pointy',
    mark: 'star',
    mouth: 'smile',
  },
  {
    id: 'menta',
    bg: 'var(--color-mint)',
    face: 'var(--color-cream)',
    accent: 'var(--color-ink)',
    ear: 'round',
    mark: 'blush',
    mouth: 'open',
  },
  {
    id: 'coral',
    bg: 'var(--color-coral)',
    face: 'var(--color-cream)',
    accent: 'var(--color-ink)',
    ear: 'long',
    mark: 'spots',
    mouth: 'smile',
  },
  {
    id: 'cielo',
    bg: 'var(--color-sky)',
    face: 'var(--color-cream)',
    accent: 'var(--color-grape-deep)',
    ear: 'antenna',
    mark: 'none',
    mouth: 'tongue',
  },
  {
    id: 'uva',
    bg: 'var(--color-grape)',
    face: 'var(--color-cream)',
    accent: 'var(--color-sun)',
    ear: 'horn',
    mark: 'star',
    mouth: 'smile',
  },
  {
    id: 'limon',
    bg: 'var(--color-star)',
    face: 'var(--color-cream)',
    accent: 'var(--color-coral)',
    ear: 'fin',
    mark: 'heart',
    mouth: 'open',
  },
  {
    id: 'nube',
    bg: 'var(--color-cream)',
    face: '#ffffff',
    accent: 'var(--color-sky)',
    ear: 'tuft',
    mark: 'glasses',
    mouth: 'smile',
  },
  {
    id: 'bosque',
    bg: 'var(--color-grape-deep)',
    face: 'var(--color-mint)',
    accent: 'var(--color-ink)',
    ear: 'pointy',
    mark: 'spots',
    mouth: 'tongue',
  },
  {
    id: 'fresa',
    bg: 'var(--color-coral)',
    face: 'var(--color-cream)',
    accent: 'var(--color-sun)',
    ear: 'round',
    mark: 'heart',
    mouth: 'open',
  },
  {
    id: 'luna',
    bg: 'var(--color-ink)',
    face: 'var(--color-cream)',
    accent: 'var(--color-sky)',
    ear: 'long',
    mark: 'blush',
    mouth: 'smile',
  },
  {
    id: 'kiwi',
    bg: 'var(--color-sky)',
    face: 'var(--color-sun)',
    accent: 'var(--color-ink)',
    ear: 'tuft',
    mark: 'star',
    mouth: 'tongue',
  },
  {
    id: 'chispa',
    bg: 'var(--color-sun)',
    face: 'var(--color-cream)',
    accent: 'var(--color-coral)',
    ear: 'antenna',
    mark: 'glasses',
    mouth: 'open',
  },
] as const satisfies readonly AvatarSpec[]

export type Avatar = (typeof AVATARS)[number]
export type AvatarId = Avatar['id']

export function getAvatar(avatarId: string | undefined): Avatar {
  return AVATARS.find((avatar) => avatar.id === avatarId) ?? AVATARS[0]
}
