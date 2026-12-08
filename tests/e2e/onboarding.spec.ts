import { expect, test } from '@playwright/test'
import { es } from '../../src/i18n/es'
import { hashPin } from '../../src/lib/pin'
import {
  CHILD_NAME,
  PIN,
  completeOnboarding,
  readIndexedDB,
} from './helpers'

test('instalación nueva muestra onboarding y oculta la navegación', async ({
  page,
}) => {
  await page.goto('/')

  await expect(
    page.getByRole('heading', { name: es.onboardingPinTitle }),
  ).toBeVisible()
  await expect(page.getByRole('navigation')).toHaveCount(0)
})

test('PIN distinto en confirmación no avanza', async ({ page }) => {
  await page.goto('/')

  await page.locator('#onboarding-pin').fill(PIN)
  await page.locator('#onboarding-pin-confirm').fill('4321')
  await page.getByRole('button', { name: es.onboardingContinue }).click()

  await expect(page.getByText(es.pinErrorMismatch)).toBeVisible()
  await expect(
    page.getByRole('heading', { name: es.onboardingChildTitle }),
  ).toHaveCount(0)
})

test('onboarding persiste perfil y guarda el PIN hasheado', async ({
  page,
}) => {
  await completeOnboarding(page)

  const { settings, children } = await readIndexedDB(page)
  expect(settings).toBeDefined()
  expect(settings?.pinSalt).toMatch(/^[a-f0-9]{32}$/)
  expect(settings?.pinHash).toMatch(/^[a-f0-9]{64}$/)

  const expectedHash = await hashPin(PIN, settings?.pinSalt ?? '')
  expect(settings?.pinHash).toBe(expectedHash)

  expect(children).toHaveLength(1)
  const child = children[0]
  expect(child.name).toBe(CHILD_NAME)
  expect(child.avatarId).toBe('kiwi')
  expect(child.weeklyGoalStars).toBe(0)
  expect(settings?.lastChildId).toBe(child.id)

  await page.reload()
  await expect(
    page.getByRole('heading', { name: es.onboardingPinTitle }),
  ).toHaveCount(0)
  await expect(page.getByText(es.childHello(CHILD_NAME))).toBeVisible()
})

test('Modo Padre pide PIN, rechaza el incorrecto y se bloquea al salir', async ({
  page,
}) => {
  await completeOnboarding(page)

  await page.getByRole('button', { name: es.modeChild }).click()
  await expect(page.getByText(es.childHello(CHILD_NAME))).toBeVisible()

  await page.getByRole('button', { name: es.modeParent }).click()
  await expect(page.getByText(es.parentGateIntro)).toBeVisible()

  await page.locator('#parent-gate-pin').fill('0000')
  await page.getByRole('button', { name: es.parentGateSubmit }).click()
  await expect(page.getByText(es.parentGateError)).toBeVisible()
  await expect(page.getByText(es.parentIntro)).toHaveCount(0)

  await page.locator('#parent-gate-pin').fill(PIN)
  await page.getByRole('button', { name: es.parentGateSubmit }).click()
  await expect(page.getByText(es.parentIntro)).toBeVisible()

  await page.getByRole('button', { name: es.modeChild }).click()
  await page.getByRole('button', { name: es.modeParent }).click()
  await expect(page.getByText(es.parentGateIntro)).toBeVisible()
})
