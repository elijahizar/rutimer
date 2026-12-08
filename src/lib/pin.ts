/**
 * PIN del padre: 4 dígitos, SHA-256 + salt aleatorio.
 * El PIN en claro nunca sale del estado efímero de la UI ni se persiste.
 */

export const PIN_LENGTH = 4
const SALT_BYTES = 16

export function isValidPin(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin)
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  )
}

export function generateSalt(): string {
  const bytes = new Uint8Array(SALT_BYTES)
  crypto.getRandomValues(bytes)
  return toHex(bytes)
}

async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return toHex(new Uint8Array(digest))
}

export function hashPin(pin: string, salt: string): Promise<string> {
  return sha256Hex(`${salt}:${pin}`)
}

export async function verifyPin(
  pin: string,
  salt: string,
  expectedHash: string,
): Promise<boolean> {
  if (!isValidPin(pin)) return false
  const actualHash = await hashPin(pin, salt)
  return actualHash === expectedHash
}
