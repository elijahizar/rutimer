import { expect, test, type Page } from '@playwright/test'
import type { TemplateId } from '../../src/data/templates'
import { es } from '../../src/i18n/es'
import {
  completeOnboarding,
  readIndexedDB,
  unlockParentMode,
} from './helpers'

const NIGHT_START_MINUTES = [1170, 1200, 1220, 1230, 1240, 1260]

async function applyTemplate(page: Page, templateId: TemplateId): Promise<void> {
  await page.getByRole('button', { name: es.templateNames[templateId] }).click()
  await expect(page.getByText(es.templateNames[templateId])).toBeVisible()
}

async function applyBothTemplates(page: Page): Promise<void> {
  await applyTemplate(page, 'morning-school')
  await applyTemplate(page, 'night')
}

function taskRow(page: Page, taskName: string) {
  return page.getByRole('listitem').filter({ hasText: taskName })
}

test('aplicar la plantilla «Rutina de noche» crea la rutina de todos los días', async ({
  page,
}) => {
  await completeOnboarding(page)

  await applyTemplate(page, 'night')

  const tasks = page
    .getByRole('list', { name: es.routineTasksLabel })
    .getByRole('listitem')
  await expect(tasks).toHaveCount(6)
  await expect(
    tasks.filter({ hasText: es.taskNames.cenar }).getByRole('textbox'),
  ).toHaveValue('19:30')
  await expect(
    tasks.filter({ hasText: es.taskNames['ir-a-dormir'] }).getByRole('textbox'),
  ).toHaveValue('21:00')

  const { routines } = await readIndexedDB(page)
  expect(routines).toHaveLength(1)
  const routine = routines[0]
  expect(routine.templateId).toBe('night')
  expect(routine.days).toEqual([0, 1, 2, 3, 4, 5, 6])
  expect(routine.tasks.map((task) => task.startMinutes)).toEqual(
    NIGHT_START_MINUTES,
  )
  for (const task of routine.tasks) {
    expect(task.durationMinutes).toBeGreaterThan(0)
  }
})

test('crear una tarea personalizada (nombre libre + icono + hora) persiste', async ({
  page,
}) => {
  await completeOnboarding(page)
  await applyTemplate(page, 'morning-school')

  await page.getByRole('button', { name: es.addTask }).click()
  // Icono de la biblioteca: su nombre pre-rellena el campo, editable.
  await page.getByRole('button', { name: es.taskNames['hacer-ejercicio'] }).click()
  await page
    .getByRole('textbox', { name: es.addTaskNameLabel })
    .fill('Saltar la comba')
  // Hora por defecto: fin de la última tarea (08:00 + 5 min).
  await expect(
    page.getByRole('textbox', { name: es.addTaskTimeLabel }),
  ).toHaveValue('08:05')
  await page.getByRole('button', { name: es.addTaskSubmit, exact: true }).click()

  const row = taskRow(page, 'Saltar la comba')
  await expect(row).toBeVisible()
  await expect(row.getByRole('textbox')).toHaveValue('08:05')
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()

  await page.reload()
  await unlockParentMode(page)
  await expect(taskRow(page, 'Saltar la comba')).toBeVisible()

  const { routines } = await readIndexedDB(page)
  const added = routines[0].tasks.find((task) => task.name === 'Saltar la comba')
  expect(added).toBeDefined()
  expect(added?.iconId).toBe('ball')
  expect(added?.startMinutes).toBe(485)
  expect(added?.durationMinutes).toBe(15)
  expect(added?.useTTS).toBe(true)
})

test('quitar una tarea persiste tras recargar', async ({ page }) => {
  await completeOnboarding(page)
  await applyTemplate(page, 'morning-school')

  await taskRow(page, es.taskNames.despertarse)
    .getByRole('button', { name: es.removeTask(es.taskNames.despertarse) })
    .click()

  await expect(
    page.getByRole('listitem').filter({ hasText: es.taskNames.despertarse }),
  ).toHaveCount(0)
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()

  await page.reload()
  await unlockParentMode(page)
  await expect(
    page.getByRole('listitem').filter({ hasText: es.taskNames.despertarse }),
  ).toHaveCount(0)

  const { routines } = await readIndexedDB(page)
  expect(routines[0].tasks).toHaveLength(7)
})

test('arrastrar una tarea la reordena y persiste tras recargar', async ({
  page,
}) => {
  await completeOnboarding(page)
  await applyTemplate(page, 'morning-school')

  const handle = page.getByRole('button', {
    name: es.dragHandle(es.taskNames.despertarse),
  })
  // El asa puede quedar bajo el pliegue: primero se hace visible.
  await handle.scrollIntoViewIfNeeded()
  const box = await handle.boundingBox()
  expect(box).not.toBeNull()

  // Un arrastre de ~80 px cruza media fila: intercambio con la siguiente.
  await page.mouse.move(box!.x + 5, box!.y + 5)
  await page.mouse.down()
  await page.mouse.move(box!.x + 5, box!.y + 85, { steps: 10 })
  await page.mouse.up()

  await expect(
    page
      .getByRole('list', { name: es.routineTasksLabel })
      .getByRole('listitem')
      .first(),
  ).toContainText(es.taskNames['lavarse-la-cara'])
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()

  await page.reload()
  await unlockParentMode(page)

  const { routines } = await readIndexedDB(page)
  expect(routines[0].tasks[0].name).toBe(es.taskNames['lavarse-la-cara'])
  expect(routines[0].tasks[1].name).toBe(es.taskNames.despertarse)
})

test('una tarea que cae dentro del rango de otra avisa sin bloquear', async ({
  page,
}) => {
  await completeOnboarding(page)
  await applyTemplate(page, 'morning-school')

  // La plantilla aplicada no tiene avisos.
  await expect(page.getByText(es.taskOverlaps)).toHaveCount(0)

  // Dientes 07:45 → 07:50: cae dentro de la ventana de «Ponerse los zapatos».
  const row = taskRow(page, es.taskNames['lavarse-los-dientes'])
  await row.getByRole('button', { name: es.timeMore }).click()

  await expect(row.getByRole('textbox')).toHaveValue('07:50')
  await expect(page.getByText(es.taskOverlaps)).toHaveCount(2)
  // No bloquea: la hora quedó aplicada.
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()

  await page.reload()
  await unlockParentMode(page)
  await expect(page.getByText(es.taskOverlaps)).toHaveCount(2)
})

test('dos rutinas del mismo niño que se cruzan avisan en el listado', async ({
  page,
}) => {
  await completeOnboarding(page)
  await applyBothTemplates(page)

  // Sin conflictos con las plantillas tal cual.
  await expect(
    page.getByText(es.routineConflicts(es.templateNames['morning-school'])),
  ).toHaveCount(0)

  // Cenar 19:30 → 07:40: el span de la noche cruza la mañana (día común).
  const row = taskRow(page, es.taskNames.cenar)
  await row
    .getByRole('button', { name: es.timeLess })
    .click({ clickCount: 142 })

  await expect(row.getByRole('textbox')).toHaveValue('07:40')
  await expect(
    page.getByText(es.routineConflicts(es.templateNames['morning-school'])),
  ).toBeVisible()
  await expect(
    page.getByText(es.routineConflicts(es.templateNames.night)),
  ).toBeVisible()
})

test('eliminar una rutina pide confirmación y persiste', async ({ page }) => {
  await completeOnboarding(page)
  await applyTemplate(page, 'morning-school')

  await page.getByRole('button', { name: es.deleteRoutine }).click()
  await expect(
    page.getByText(es.deleteRoutineConfirm, { exact: true }),
  ).toBeVisible()

  // Cancelar conserva la rutina.
  await page.getByRole('button', { name: es.deleteRoutineCancel }).click()
  await expect(
    page.getByRole('listitem').filter({ hasText: es.taskNames.despertarse }),
  ).toHaveCount(1)

  await page.getByRole('button', { name: es.deleteRoutine }).click()
  await page.getByRole('button', { name: es.deleteRoutineConfirmYes }).click()

  await expect(
    page.getByRole('listitem').filter({ hasText: es.taskNames.despertarse }),
  ).toHaveCount(0)
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()

  await page.reload()
  await unlockParentMode(page)

  const { routines } = await readIndexedDB(page)
  expect(routines).toHaveLength(0)
})

test('en móvil las filas de tareas no desbordan a la derecha', async ({
  page,
}) => {
  const width = 360
  await page.setViewportSize({ width, height: 812 })
  await completeOnboarding(page)
  await applyTemplate(page, 'morning-school')

  const rows = page
    .getByRole('list', { name: es.routineTasksLabel })
    .getByRole('listitem')
  await expect(rows).toHaveCount(8)

  const documentWidth = await page.evaluate(
    () => document.documentElement.scrollWidth,
  )
  expect(documentWidth).toBeLessThanOrEqual(width)

  const boxes = await rows.evaluateAll((elements) =>
    elements.map((element) => {
      const rect = element.getBoundingClientRect()
      return { left: rect.left, right: rect.right }
    }),
  )
  for (const box of boxes) {
    expect(box.left).toBeGreaterThanOrEqual(0)
    expect(box.right).toBeLessThanOrEqual(width)
  }

  // El input de hora sigue siendo cómodo, no un campo diminuto.
  const timeInput = await rows.first().getByRole('textbox').boundingBox()
  expect(timeInput?.width).toBeGreaterThanOrEqual(76)
})

test('el editor solo está disponible tras validar el PIN del padre', async ({
  page,
}) => {
  await completeOnboarding(page)
  await applyTemplate(page, 'morning-school')

  await page.reload()

  // Arranque en Modo Niño: nada de edición expuesta.
  await expect(page.getByRole('button', { name: es.addTask })).toHaveCount(0)
  await expect(page.getByRole('button', { name: es.deleteRoutine })).toHaveCount(0)

  await unlockParentMode(page)
  await expect(page.getByRole('button', { name: es.addTask })).toBeVisible()
})
