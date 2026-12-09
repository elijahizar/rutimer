import { expect, test, type Page } from '@playwright/test'
import { es } from '../../src/i18n/es'
import { completeOnboarding } from './helpers'
import { installAudioStub } from './stubs'

/** Martes 2026-12-08 a las HH:MM locales. */
function at(hour: number, minute: number): number {
  const date = new Date(2026, 11, 8)
  date.setHours(hour, minute, 0, 0)
  return date.getTime()
}

/** Onboarding + plantilla de mañana con el reloj pausado a las 07:05. */
async function openMorningDashboard(page: Page, goal = false): Promise<void> {
  await page.clock.install({ time: at(7, 5) - 60_000 })
  await installAudioStub(page)
  await completeOnboarding(page)
  if (goal) {
    await page.getByRole('button', { name: es.goalMore }).click()
    await expect(page.getByText(es.goalStarsValue(1))).toBeVisible()
  }
  await page
    .getByRole('button', { name: es.templateNames['morning-school'] })
    .click()
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()
  await page.clock.pauseAt(at(7, 5))
  await page.getByRole('button', { name: es.modeChild }).click()
}

/** true si el foco está dentro del diálogo (no en el chrome del navegador). */
function focusInDialog(page: Page): Promise<boolean> {
  return page.evaluate(() => document.activeElement?.closest('dialog') !== null)
}

/** true si el foco alcanzó contenido de fondo (header/main), señal de fuga. */
function focusInBackground(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const active = document.activeElement
    return (
      active !== null &&
      (active.closest('header') !== null || active.closest('main') !== null)
    )
  })
}

async function bodyOverflow(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.body).overflow)
}

test('gate del PIN: focus trap, fondo inert, Escape y foco restaurado', async ({
  page,
}) => {
  await completeOnboarding(page)
  await page.reload()

  const opener = page.getByRole('button', { name: es.modeParent })
  await opener.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(page.locator('#parent-gate-pin')).toBeFocused()
  await expect.poll(() => bodyOverflow(page)).toBe('hidden')

  // Tab y Shift+Tab pueden pasar por el chrome del navegador, nunca por el
  // contenido de fondo: el resto del documento está inert.
  let tabsInside = 0
  for (let i = 0; i < 8; i += 1) {
    await page.keyboard.press('Tab')
    expect(await focusInBackground(page)).toBe(false)
    if (await focusInDialog(page)) tabsInside += 1
  }
  for (let i = 0; i < 8; i += 1) {
    await page.keyboard.press('Shift+Tab')
    expect(await focusInBackground(page)).toBe(false)
  }
  expect(tabsInside).toBeGreaterThan(0)

  // El fondo es inert: ni siquiera un focus() programático lo alcanza.
  const reachedBackground = await page.evaluate(() => {
    const button = document.querySelector('header button')
    if (button instanceof HTMLElement) button.focus()
    return document.activeElement?.closest('header') !== null
  })
  expect(reachedBackground).toBe(false)

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(opener).toBeFocused()
  await expect.poll(() => bodyOverflow(page)).toBe('visible')
})

test('gate rápido: Escape cierra sin pausar y devuelve el foco al botón', async ({
  page,
}) => {
  await openMorningDashboard(page)

  const opener = page.getByRole('button', { name: es.pauseRoutine })
  await opener.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(page.locator('#quick-gate-answer')).toBeFocused()
  await expect.poll(() => bodyOverflow(page)).toBe('hidden')

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(opener).toBeFocused()
  await expect(page.getByText(es.routinePaused)).toBeHidden()
  await expect.poll(() => bodyOverflow(page)).toBe('visible')
})

test('progressbars: min/max/now y actualización con reloj y estrellas', async ({
  page,
}) => {
  await openMorningDashboard(page, true)

  const taskBar = page.getByRole('progressbar', {
    name: es.childProgressLabel(es.taskNames.despertarse),
  })
  const goalBar = page.getByRole('progressbar', {
    name: es.childGoalProgressLabel(1),
  })

  // 07:05 de una ventana 07:00–07:10 → 50 %.
  await expect(taskBar).toHaveAttribute('aria-valuemin', '0')
  await expect(taskBar).toHaveAttribute('aria-valuemax', '100')
  await expect(taskBar).toHaveAttribute('aria-valuenow', '50')
  await expect(goalBar).toHaveAttribute('aria-valuenow', '0')

  // 07:07 → 70 %, sin tocar el marcado.
  await page.clock.fastForward(2 * 60_000)
  await expect(taskBar).toHaveAttribute('aria-valuenow', '70')

  // La estrella de Despertarse completa la meta de 1 → 100 %.
  await page.getByRole('button', { name: es.doneButton }).click()
  await expect(goalBar).toHaveAttribute('aria-valuenow', '100')
})
