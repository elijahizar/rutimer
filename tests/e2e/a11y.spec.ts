import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { es } from '../../src/i18n/es'
import { completeOnboarding } from './helpers'

const AXE_PATH = path.join(process.cwd(), 'node_modules/axe-core/axe.min.js')

interface AxeViolation {
  id: string
  impact: string | null
  help: string
  nodes: Array<{ target: Array<string | string[]>; failureSummary?: string }>
}

interface AxeWindow {
  axe: {
    run: (
      context: Document,
      options: { runOnly: { type: 'tag'; values: string[] } },
    ) => Promise<{ violations: AxeViolation[] }>
  }
}

/** Deja terminar las animaciones finitas (pop/enter) antes de medir color. */
async function settleAnimations(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const animations = document.getAnimations().filter((animation) => {
      const timing = animation.effect?.getComputedTiming()
      return timing !== undefined && timing.endTime !== Number.POSITIVE_INFINITY
    })
    await Promise.all(animations.map((animation) => animation.finished.catch(() => undefined)))
  })
}

/**
 * Auditoría WCAG 2.1 A/AA con axe-core. Se inyecta como init script porque la
 * CSP estricta del build bloquea `page.addScriptTag`.
 */
async function expectNoA11yViolations(page: Page, view: string): Promise<void> {
  await settleAnimations(page)
  const violations = await page.evaluate(async () => {
    const axe = (window as unknown as AxeWindow).axe
    const report = await axe.run(document, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
      },
    })
    return report.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      targets: violation.nodes.map((node) => node.target.flat().join(' ')),
    }))
  })
  expect(violations, `axe en ${view}`).toEqual([])
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript({ path: AXE_PATH })
})

test('onboarding sin violaciones WCAG A/AA', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#onboarding-pin')).toBeVisible()
  await expectNoA11yViolations(page, 'onboarding')
})

test('Modo Padre con plantilla sin violaciones WCAG A/AA', async ({ page }) => {
  await completeOnboarding(page)
  await page
    .getByRole('button', { name: es.templateNames['morning-school'] })
    .click()
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()
  await expectNoA11yViolations(page, 'Modo Padre')
})

test('gate de PIN sin violaciones WCAG A/AA', async ({ page }) => {
  await completeOnboarding(page)
  await page.reload()
  await page.getByRole('button', { name: es.modeParent }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expectNoA11yViolations(page, 'ParentGate')
})

test('dashboard del niño sin violaciones WCAG A/AA', async ({ page }) => {
  const time = new Date(2026, 11, 8, 7, 5).getTime()
  await page.clock.install({ time: time - 60_000 })
  await completeOnboarding(page)
  await page
    .getByRole('button', { name: es.templateNames['morning-school'] })
    .click()
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()
  await page.clock.pauseAt(time)
  await page.getByRole('button', { name: es.modeChild }).click()
  await expect(page.getByRole('timer')).toBeVisible()
  // axe usa setTimeout: con el reloj congelado nunca terminaría.
  await page.clock.resume()
  await expectNoA11yViolations(page, 'dashboard del niño')
})
