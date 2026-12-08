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
 * Lee los ajustes globales sin crearlos. La primera fila solo se escribe
 * cuando el onboarding termina, para poder distinguir una instalación nueva.
 */
export async function getSettings(): Promise<Settings | undefined> {
  return db.settings.get(SETTINGS_ID)
}

export interface InitialFamilyInput {
  pinHash: string
  pinSalt: string
  child: Child
}

/**
 * Crea la configuración inicial y el primer perfil en una sola transacción:
 * o queda todo guardado, o no se guarda nada (evita onboards a medias).
 * Si ya existían ajustes del issue #1, conserva sus valores (p. ej. volúmenes).
 */
export async function createInitialFamily({
  pinHash,
  pinSalt,
  child,
}: InitialFamilyInput): Promise<Settings> {
  return db.transaction('rw', db.settings, db.children, async () => {
    const existing = await db.settings.get(SETTINGS_ID)
    const settings: Settings = {
      ...(existing ?? { id: SETTINGS_ID, ...DEFAULT_SETTINGS }),
      id: SETTINGS_ID,
      pinHash,
      pinSalt,
      lastChildId: child.id,
    }

    await db.settings.put(settings)
    await db.children.put(child)
    return settings
  })
}
