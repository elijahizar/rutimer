import { expect, test, type Page } from '@playwright/test'
import { es } from '../../src/i18n/es'
import {
  completeOnboarding,
  readIndexedDB,
  unlockParentMode,
} from './helpers'

const EXPECTED_START_MINUTES = [420, 430, 435, 445, 465, 470, 475, 480]

async function applyMorningTemplate(page: Page): Promise<void> {
  await page
    .getByRole('button', { name: es.templateNames['morning-school'] })
    .click()
  await expect(
    page.getByText(es.templateNames['morning-school']),
  ).toBeVisible()
}

test('aplicar plantilla desde setup limpio crea la rutina activa', async ({
  page,
}) => {
  await completeOnboarding(page)

  await expect(page.getByRole('heading', { name: es.routinesTitle })).toBeVisible()
  await expect(
    page.getByRole('button', { name: es.templateNames['morning-school'] }),
  ).toBeVisible()
  await applyMorningTemplate(page)

  // Rutina visible en modo padre, con tareas ordenadas y su hora local.
  const tasks = page
    .getByRole('list', { name: es.routineTasksLabel })
    .getByRole('listitem')
  await expect(tasks).toHaveCount(8)
  await expect(
    tasks
      .filter({ hasText: es.taskNames.despertarse })
      .getByRole('textbox'),
  ).toHaveValue('07:00')
  await expect(
    tasks.filter({ hasText: es.taskNames['salir-de-casa'] }).getByRole('textbox'),
  ).toHaveValue('08:00')

  const { routines } = await readIndexedDB(page)
  expect(routines).toHaveLength(1)

  const routine = routines[0]
  expect(routine.name).toBe(es.templateNames['morning-school'])
  expect(routine.templateId).toBe('morning-school')
  expect(routine.days).toEqual([1, 2, 3, 4, 5])
  expect(routine.disabledDates).toEqual([])
  expect(routine.tasks).toHaveLength(8)
  expect(routine.tasks.map((task) => task.startMinutes)).toEqual(
    EXPECTED_START_MINUTES,
  )
  for (const task of routine.tasks) {
    expect(Number.isInteger(task.startMinutes)).toBe(true)
    expect(task.iconId).not.toBe('')
  }
})

test('biblioteca de tareas ofrece al menos 25 tareas', async ({ page }) => {
  await completeOnboarding(page)

  // El resumen de la biblioteca (hay más <details> desde la issue #8).
  await page.getByText(es.libraryTitle).click()
  const items = page
    .getByRole('list', { name: es.libraryTitle })
    .getByRole('listitem')
  await expect(items.first()).toBeVisible()

  const count = await items.count()
  expect(count).toBeGreaterThanOrEqual(25)
})

test('marcar sábado persiste tras recargar', async ({ page }) => {
  await completeOnboarding(page)
  await applyMorningTemplate(page)

  const saturday = page.getByRole('button', { name: es.dayNames[6] })
  await expect(saturday).toHaveAttribute('aria-pressed', 'false')
  await saturday.click()
  await expect(saturday).toHaveAttribute('aria-pressed', 'true')
  // El indicador «Guardado» confirma la escritura en IndexedDB antes de recargar.
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()

  await page.reload()
  await unlockParentMode(page)
  await expect(
    page.getByRole('button', { name: es.dayNames[6] }),
  ).toHaveAttribute('aria-pressed', 'true')

  const { routines } = await readIndexedDB(page)
  expect(routines[0].days).toEqual([1, 2, 3, 4, 5, 6])
})

test('sumar 5 minutos a una tarea persiste tras recargar', async ({ page }) => {
  await completeOnboarding(page)
  await applyMorningTemplate(page)

  const row = page
    .getByRole('listitem')
    .filter({ hasText: es.taskNames.despertarse })
  await row.getByRole('button', { name: es.timeMore }).click()
  await expect(row.getByRole('textbox')).toHaveValue('07:05')
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()

  await page.reload()
  await unlockParentMode(page)
  await expect(
    page
      .getByRole('listitem')
      .filter({ hasText: es.taskNames.despertarse })
      .getByRole('textbox'),
  ).toHaveValue('07:05')

  const { routines } = await readIndexedDB(page)
  expect(routines[0].tasks[0].startMinutes).toBe(425)
})

test('la misma plantilla no se puede duplicar para el mismo niño', async ({
  page,
}) => {
  await completeOnboarding(page)
  await applyMorningTemplate(page)

  // El botón de la plantilla desaparece: no hay forma de duplicarla.
  await expect(
    page.getByRole('button', { name: es.templateNames['morning-school'] }),
  ).toHaveCount(0)

  const { routines } = await readIndexedDB(page)
  expect(routines).toHaveLength(1)
})
