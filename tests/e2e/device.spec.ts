import { expect, test, type Page } from '@playwright/test'
import { es } from '../../src/i18n/es'
import {
  completeOnboarding,
  readIndexedDB,
  unlockParentMode,
  type StoredDayLog,
} from './helpers'
import {
  installWakeLockStub,
  readWakeLock,
  simulateReturnFromBackground,
} from './stubs'

/**
 * Reloj falso: miércoles 2026-12-09 (la plantilla «Rutina de noche» es
 * todos los días). Ventanas: Cenar 19:30–20:00, Bañarse 20:00–20:20,
 * Pijama 20:20–20:25, [hueco 20:25–20:30], Dientes 20:30–20:35,
 * Cuento 20:40–20:55. Gracia: 19:00–21:25.
 */
function at(hour: number, minute: number): number {
  const date = new Date(2026, 11, 9)
  date.setHours(hour, minute, 0, 0)
  return date.getTime()
}

/** Onboarding + plantilla noche + entrada al Modo Niño en `time` exacto. */
async function openChildDashboard(page: Page, time: number): Promise<void> {
  await page.clock.install({ time: time - 60_000 })
  await completeOnboarding(page)
  await page.getByRole('button', { name: es.templateNames.night }).click()
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()
  await page.clock.pauseAt(time)
  await page.getByRole('button', { name: es.modeChild }).click()
}

test('«Desactivar hoy»: no auto-arranca y se re-activa el mismo día', async ({
  page,
}) => {
  await openChildDashboard(page, at(19, 35))

  // Volvemos al Modo Padre (el PIN ya actuó de gate) y desactivamos hoy.
  await unlockParentMode(page)
  await page.getByRole('button', { name: es.routineDisableToday }).click()
  await expect(page.getByText(es.routineDisabledToday)).toBeVisible()
  await expect(
    page.getByRole('button', { name: es.routineEnableToday }),
  ).toBeVisible()
  await expect
    .poll(async () => (await readIndexedDB(page)).routines[0]?.disabledDates)
    .toEqual(['2026-12-09'])

  // Modo Niño a las 19:35 (Cenar en curso): la rutina NO auto-arranca.
  await page.getByRole('button', { name: es.modeChild }).click()
  await expect(page.getByText(es.childNoRoutineNow)).toBeVisible()
  await expect(
    page.getByRole('heading', { name: es.taskNames.cenar }),
  ).toHaveCount(0)

  // Re-activable el mismo día: la tarea en curso vuelve al dashboard.
  await unlockParentMode(page)
  await page.getByRole('button', { name: es.routineEnableToday }).click()
  await expect
    .poll(async () => (await readIndexedDB(page)).routines[0]?.disabledDates)
    .toEqual([])
  await page.getByRole('button', { name: es.modeChild }).click()
  await expect(page.getByRole('heading', { name: es.taskNames.cenar })).toBeVisible()
})

test('wake lock: solicitado con tarea en curso y liberado al perderla o terminar', async ({
  page,
}) => {
  await installWakeLockStub(page)
  await openChildDashboard(page, at(19, 35))

  // 19:35, Cenar en curso: un lock solicitado, ninguno liberado.
  await expect(page.getByRole('heading', { name: es.taskNames.cenar })).toBeVisible()
  await expect.poll(async () => (await readWakeLock(page)).requests).toBe(1)
  expect((await readWakeLock(page)).releases).toBe(0)

  // 20:27, hueco Pijama→Dientes: sin tarea en curso, el lock se libera.
  await page.clock.fastForward(52 * 60_000)
  await expect(page.getByText(es.childUpNext)).toBeVisible()
  await expect.poll(async () => (await readWakeLock(page)).releases).toBe(1)
  expect((await readWakeLock(page)).requests).toBe(1)

  // 20:32, Dientes en curso: re-solicitud con la nueva tarea.
  await page.clock.fastForward(5 * 60_000)
  await expect(
    page.getByRole('heading', { name: es.taskNames['lavarse-los-dientes'] }),
  ).toBeVisible()
  await expect.poll(async () => (await readWakeLock(page)).requests).toBe(2)

  // 21:26, tras «Ir a dormir» (21:00–21:05): sin tarea en curso, lock libre.
  // La rutina sigue en gracia (hasta 21:35) mostrando el cierre amable.
  await page.clock.fastForward(54 * 60_000)
  await expect(page.getByText(es.childRoutineDone)).toBeVisible()
  await expect.poll(async () => (await readWakeLock(page)).releases).toBe(2)
  expect((await readWakeLock(page)).requests).toBe(2)

  // 21:36, gracia terminada: la rutina se despide y nada vuelve a pedir lock.
  await page.clock.fastForward(10 * 60_000)
  await expect(page.getByText(es.childNoRoutineNow)).toBeVisible()
  expect(await readWakeLock(page)).toEqual({ requests: 2, releases: 2 })
})

test('wake lock: re-adquisición al volver a la app (visibilitychange)', async ({
  page,
}) => {
  await installWakeLockStub(page)
  await openChildDashboard(page, at(19, 36))

  await expect.poll(async () => (await readWakeLock(page)).requests).toBe(1)

  // El navegador liberó el lock (pestaña oculta) y la app vuelve a ser
  // visible: se recupera con una nueva solicitud, sin doble liberación.
  await simulateReturnFromBackground(page)
  await expect.poll(async () => (await readWakeLock(page)).requests).toBe(2)
  expect((await readWakeLock(page)).releases).toBe(0)
})

test('wake lock no soportado: instrucción fija en Audio y rutina normal', async ({
  page,
}) => {
  // Sin API: la app debe degradarse a la instrucción del padre, sin romperse.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      get: () => undefined,
    })
  })
  await page.clock.install({ time: at(19, 0) })
  await completeOnboarding(page)

  await expect(page.getByText(es.wakeLockUnsupported)).toBeVisible()

  // La rutina sigue su curso sin wake lock.
  await page.getByRole('button', { name: es.templateNames.night }).click()
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()
  await page.clock.pauseAt(at(19, 35))
  await page.getByRole('button', { name: es.modeChild }).click()
  await expect(page.getByRole('heading', { name: es.taskNames.cenar })).toBeVisible()
})

test('purga: los DayLog de más de 180 días se borran al iniciar', async ({
  page,
}) => {
  await page.clock.install({ time: at(12, 0) })
  await completeOnboarding(page)

  const childId = (await readIndexedDB(page)).children.at(0)?.id
  if (childId === undefined) throw new Error('onboarding did not create a child')

  const seedDayLog = (date: string): StoredDayLog => ({
    id: `${childId}:${date}`,
    childId,
    date,
    routineId: 'seed-routine',
    entries: [],
    session: { startedAt: 0 },
  })

  // Uno anterior al corte (2026-06-12) y uno reciente que debe conservarse.
  for (const date of ['2026-06-01', '2026-12-08']) {
    await page.evaluate(async (log) => {
      const openDb = () =>
        new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open('rutimer')
          request.onsuccess = () => resolve(request.result)
          request.onerror = () => reject(request.error)
        })
      const put = (database: IDBDatabase) =>
        new Promise<void>((resolve, reject) => {
          const tx = database.transaction('dayLogs', 'readwrite')
          tx.objectStore('dayLogs').put(log)
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
        })
      const database = await openDb()
      await put(database)
      database.close()
    }, seedDayLog(date))
  }

  await page.reload()
  await expect(page.getByText(es.childNoRoutineNow)).toBeVisible()

  const logs = await readIndexedDB(page)
  expect(logs.dayLogs.map((log) => log.date)).toEqual(['2026-12-08'])
})
