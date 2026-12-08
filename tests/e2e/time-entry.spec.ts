import { expect, test, type Page } from '@playwright/test'
import { es } from '../../src/i18n/es'
import {
  completeOnboarding,
  readIndexedDB,
  unlockParentMode,
} from './helpers'

/**
 * Siembra una rutina guardada por código pre-#4: sin `durationMinutes`
 * (ADR-0003). En #4 el campo se volvió obligatorio y esta fila legacy
 * envenenaba `suggestTaskStart` con NaN → «NaN:NaN» en el picker.
 */
async function seedLegacyRoutine(page: Page, childId: string): Promise<void> {
  await page.evaluate(
    (id) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('rutimer')
        request.onsuccess = () => {
          const database = request.result
          const tx = database.transaction('routines', 'readwrite')
          tx.objectStore('routines').put({
            id: 'legacy-routine',
            childId: id,
            name: 'Legacy',
            iconId: 'backpack',
            days: [1],
            disabledDates: [],
            tasks: [
              {
                id: 'legacy-task',
                name: 'Despertarse',
                iconId: 'wake-up-sun',
                startMinutes: 420,
                useTTS: true,
              },
            ],
          })
          tx.oncomplete = () => {
            database.close()
            resolve()
          }
          tx.onerror = () => reject(tx.error)
        }
        request.onerror = () => reject(request.error)
      }),
    childId,
  )
}

test('una rutina legacy sin duración se repara al arrancar y no muestra NaN', async ({
  page,
}) => {
  await completeOnboarding(page)
  const { children } = await readIndexedDB(page)
  await seedLegacyRoutine(page, children[0].id)

  await page.reload()
  await unlockParentMode(page)

  const row = page.getByRole('listitem').filter({ hasText: 'Despertarse' })
  await expect(row.getByRole('textbox')).toHaveValue('07:00')
  await expect(page.getByText('NaN')).toHaveCount(0)

  // La reparación usa la duración sugerida del icono (wake-up-sun → 10)
  // y se persiste una sola vez.
  const { routines } = await readIndexedDB(page)
  const legacy = routines.find((routine) => routine.id === 'legacy-routine')
  expect(legacy?.tasks[0].durationMinutes).toBe(10)

  // El formulario de nueva tarea sugiere el fin de la ventana reparada.
  await page.getByRole('button', { name: es.addTask }).click()
  await expect(
    page.getByRole('textbox', { name: es.addTaskTimeLabel }),
  ).toHaveValue('07:10')
})

test('la hora se puede editar con teclado y persiste', async ({ page }) => {
  await completeOnboarding(page)
  await page.getByRole('button', { name: es.templateNames['morning-school'] }).click()
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()

  await page.getByRole('button', { name: es.addTask }).click()
  await page
    .getByRole('textbox', { name: es.addTaskNameLabel })
    .fill('Prueba teclado')

  const timeInput = page.getByRole('textbox', { name: es.addTaskTimeLabel })

  // Teclear "1935" y confirmar con Enter → 19:35.
  await timeInput.fill('1935')
  await timeInput.press('Enter')
  await expect(timeInput).toHaveValue('19:35')

  // Flechas ↑/↓ mueven en pasos de 5 sin perder el foco.
  await timeInput.press('ArrowUp')
  await expect(timeInput).toHaveValue('19:40')
  await timeInput.press('ArrowDown')
  await expect(timeInput).toHaveValue('19:35')

  // Texto imposible revierte al último valor válido en vez de romperse.
  await timeInput.fill('9999')
  await timeInput.press('Enter')
  await expect(timeInput).toHaveValue('19:35')

  await page.getByRole('button', { name: es.addTaskSubmit, exact: true }).click()
  const row = page.getByRole('listitem').filter({ hasText: 'Prueba teclado' })
  await expect(row.getByRole('textbox')).toHaveValue('19:35')

  const { routines } = await readIndexedDB(page)
  const added = routines[0].tasks.find((task) => task.name === 'Prueba teclado')
  expect(added?.startMinutes).toBe(19 * 60 + 35)
})
