import Dexie, { type Table } from 'dexie'
import {
  DEFAULT_SETTINGS,
  type Child,
  type DayLog,
  type Routine,
  type Settings,
} from '../types'

export const SETTINGS_ID = 'app'

/**
 * Persistencia local (IndexedDB via Dexie). Sin backend, sin sync.
 * Esquema v1 alineado con la sección 4 del PRD.
 */
export class RutimerDB extends Dexie {
  children!: Table<Child, string>
  routines!: Table<Routine, string>
  dayLogs!: Table<DayLog, string>
  settings!: Table<Settings, string>

  constructor() {
    super('rutimer')
    this.version(1).stores({
      children: 'id, name',
      routines: 'id, childId',
      dayLogs: 'id, childId, date',
      settings: 'id',
    })
  }
}

export const db = new RutimerDB()

/**
 * Carga los ajustes globales y crea la fila por defecto la primera vez.
 * Idempotente: seguro con el doble montaje de StrictMode.
 */
export async function loadSettings(): Promise<Settings> {
  const existing = await db.settings.get(SETTINGS_ID)
  if (existing) return existing

  const defaults: Settings = { id: SETTINGS_ID, ...DEFAULT_SETTINGS }
  await db.settings.put(defaults)
  return defaults
}
