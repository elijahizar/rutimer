import { expect, test, type Page } from '@playwright/test'
import type { TemplateId } from '../../src/data/templates'
import { es } from '../../src/i18n/es'
import { completeOnboarding, readIndexedDB } from './helpers'

/**
 * Reloj falso: martes 2026-12-08 (la plantilla «Mañana colegio» es L–V,
 * así que el día asignado coincide). Ventanas: Despertarse 07:00–07:10,
 * Lavarse la cara 07:10–07:15, Desayunar 07:25–07:45.
 */
function at(hour: number, minute: number): number {
  const date = new Date(2026, 11, 8)
  date.setHours(hour, minute, 0, 0)
  return date.getTime()
}

/**
 * Onboarding + plantilla con el reloj instalado un minuto antes del objetivo
 * (para que la carga de la página corra con timers normales) y pausa
 * EXACTA en el momento de entrar al Modo Niño.
 */
async function openChildDashboard(
  page: Page,
  time: number,
  template: TemplateId,
): Promise<void> {
  await page.clock.install({ time: time - 60_000 })
  await completeOnboarding(page)
  await page.getByRole('button', { name: es.templateNames[template] }).click()
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()
  await page.clock.pauseAt(time)
  await page.getByRole('button', { name: es.modeChild }).click()
}

test('auto-arranque: anuncia la primera tarea y arranca sola a su hora exacta', async ({
  page,
}) => {
  // 06:55: dentro de la gracia (−30) pero antes de la primera tarea.
  await openChildDashboard(page, at(6, 55), 'morning-school')

  await expect(page.getByText(es.childUpNext)).toBeVisible()
  await expect(
    page.getByRole('heading', { name: es.taskNames.despertarse }),
  ).toBeVisible()
  await expect(page.getByText(es.childStartsIn('05:00'))).toBeVisible()

  // 07:00 en punto: primera tarea en curso, cuenta atrás completa.
  await page.clock.fastForward(5 * 60_000)
  await expect(
    page.getByText(es.childTaskTimeRange('07:00', '07:10')),
  ).toBeVisible()
  await expect(page.getByRole('timer')).toContainText('10:00')
  await expect(page.getByRole('progressbar')).toBeVisible()

  // Icono de la tarea actual ≥ 40 % del ancho de pantalla (AC US-5).
  const icon = page.locator('svg[class*="w-[40vw]"]')
  const iconBox = await icon.boundingBox()
  const viewportWidth = page.viewportSize()?.width ?? 1280
  expect(iconBox?.width).toBeGreaterThanOrEqual(0.4 * viewportWidth)

  // 07:12: transición exacta a la tarea siguiente, independiente del marcado.
  await page.clock.fastForward(12 * 60_000)
  await expect(
    page.getByRole('heading', { name: es.taskNames['lavarse-la-cara'] }),
  ).toBeVisible()
  await expect(
    page.getByText(es.childTaskTimeRange('07:10', '07:15')),
  ).toBeVisible()
  await expect(page.getByRole('timer')).toContainText('03:00')

  // La sesión del día queda registrada al resolverse la rutina activa.
  await expect
    .poll(async () => (await readIndexedDB(page)).dayLogs.length)
    .toBe(1)
})

test('catch-up: abrir con la rutina avanzada salta a la tarea en curso y sobrevive la recarga', async ({
  page,
}) => {
  // 07:26: la rutina ya va por Desayunar (07:25–07:45).
  await openChildDashboard(page, at(7, 26), 'morning-school')

  await expect(
    page.getByRole('heading', { name: es.taskNames.desayunar }),
  ).toBeVisible()
  await expect(
    page.getByText(es.childTaskTimeRange('07:25', '07:45')),
  ).toBeVisible()

  // Estado serializable: DayLog del día con el inicio programado de la rutina.
  await expect
    .poll(async () => (await readIndexedDB(page)).dayLogs.length)
    .toBe(1)
  const first = await readIndexedDB(page)
  const log = first.dayLogs[0]
  expect(log.id).toBe(`${first.children[0].id}:2026-12-08`)
  expect(log.routineId).toBe(first.routines[0].id)
  expect(log.session.startedAt).toBe(at(7, 0))

  // Recarga a mitad de rutina: restaura la sesión del mismo día sin duplicar.
  await page.reload()
  await expect(
    page.getByRole('heading', { name: es.taskNames.desayunar }),
  ).toBeVisible()
  const second = await readIndexedDB(page)
  expect(second.dayLogs).toHaveLength(1)
})

test('idle sin más rutinas hoy: mensaje amable sin hora', async ({ page }) => {
  await openChildDashboard(page, at(12, 0), 'morning-school')
  await expect(page.getByText(es.childNoRoutineNow)).toBeVisible()
})

test('idle con rutina más tarde: anuncia la próxima rutina de hoy', async ({
  page,
}) => {
  await page.clock.install({ time: at(11, 59) })
  await completeOnboarding(page)
  await page.getByRole('button', { name: es.templateNames['morning-school'] }).click()
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: es.templateNames.night }).click()
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()
  await page.clock.pauseAt(at(12, 0))
  await page.getByRole('button', { name: es.modeChild }).click()

  await expect(page.getByText(es.childNextRoutine('19:30'))).toBeVisible()
})
