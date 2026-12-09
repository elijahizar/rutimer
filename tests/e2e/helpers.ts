import { expect, type Page } from '@playwright/test'
import { es } from '../../src/i18n/es'

export const PIN = '1234'
export const CHILD_NAME = 'Mateo'

export interface StoredSettings {
  id?: string
  pinHash?: string
  pinSalt?: string
  lastChildId?: string
  ttsVoiceId?: string
  volumes?: { sfx: number; voice: number }
  warningsMin?: number[]
}

export interface StoredChild {
  id: string
  name: string
  avatarId: string
  weeklyGoalStars: number
  goalRewardText?: string
  goalCelebratedWeek?: string
}

export interface StoredRoutine {
  id: string
  childId: string
  name: string
  iconId: string
  templateId?: string
  days: number[]
  disabledDates: string[]
  tasks: Array<{
    id: string
    name: string
    iconId: string
    startMinutes: number
    durationMinutes: number
    useTTS: boolean
  }>
}

export interface StoredDayLog {
  id: string
  childId: string
  date: string
  routineId: string
  entries: Array<Record<string, unknown>>
  session: { startedAt: number; pausedAt?: number; resumedAt?: number; pausedMs?: number }
}

/** Completa el onboarding desde una IndexedDB limpia; deja la app en Modo Padre. */
export async function completeOnboarding(page: Page): Promise<void> {
  await page.goto('/')

  await page.locator('#onboarding-pin').fill(PIN)
  await page.locator('#onboarding-pin-confirm').fill(PIN)
  await page.getByRole('button', { name: es.onboardingContinue }).click()

  await page.locator('#child-name').fill(CHILD_NAME)
  await page
    .getByRole('button', { name: es.avatarNames.kiwi, exact: true })
    .click()
  await page
    .getByRole('button', { name: es.onboardingStart, exact: true })
    .click()

  await expect(page.getByText(es.parentIntro)).toBeVisible()
}

/** Vuelve a entrar al Modo Padre tras una recarga (la app arranca en Modo Niño). */
export async function unlockParentMode(page: Page): Promise<void> {
  await page.getByRole('button', { name: es.modeParent }).click()
  await expect(page.getByText(es.parentGateIntro)).toBeVisible()
  await page.locator('#parent-gate-pin').fill(PIN)
  await page.getByRole('button', { name: es.parentGateSubmit }).click()
  await expect(page.getByText(es.parentIntro)).toBeVisible()
}

export async function readIndexedDB(page: Page): Promise<{
  settings: StoredSettings | undefined
  children: StoredChild[]
  routines: StoredRoutine[]
  dayLogs: StoredDayLog[]
}> {
  const snapshot = await page.evaluate(async () => {
    const openDb = () =>
      new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('rutimer')
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })

    const readAll = (database: IDBDatabase, storeName: string) =>
      new Promise<unknown[]>((resolve, reject) => {
        const request = database
          .transaction(storeName, 'readonly')
          .objectStore(storeName)
          .getAll()
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })

    const database = await openDb()
    const [settings, children, routines, dayLogs] = await Promise.all([
      readAll(database, 'settings'),
      readAll(database, 'children'),
      readAll(database, 'routines'),
      readAll(database, 'dayLogs'),
    ])
    database.close()

    return { settings, children, routines, dayLogs }
  })

  return {
    settings: snapshot.settings[0] as StoredSettings | undefined,
    children: snapshot.children as StoredChild[],
    routines: snapshot.routines as StoredRoutine[],
    dayLogs: snapshot.dayLogs as StoredDayLog[],
  }
}
