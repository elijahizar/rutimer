import { expect, test, type Page } from '@playwright/test'
import { installAudioStub, readSignals } from './stubs'
import type { TemplateId } from '../../src/data/templates'
import { es } from '../../src/i18n/es'
import { completeOnboarding, readIndexedDB } from './helpers'

/**
 * E2E de señales (#6): no se aserte audio real. Un init script stubbea
 * `AudioContext` y `speechSynthesis` y graba cada reproducción en
 * `window.__signals`; el timing sigue el patrón `page.clock` de #5
 * (`child-dashboard.spec.ts`).
 */

/** Martes 2026-12-08 (L–V, plantilla «Mañana colegio») a las HH:MM:SS locales. */
function at(hour: number, minute: number, second = 0): number {
  const date = new Date(2026, 11, 8)
  date.setHours(hour, minute, second, 0)
  return date.getTime()
}

/**
 * Onboarding + plantilla con el reloj instalado y el audio stubbeado; pausa
 * EXACTA al entrar al Modo Niño (mismo patrón que `child-dashboard.spec.ts`).
 * Mañana (L–V): Despertarse 07:00–07:10, Lavarse la cara 07:10–07:15,
 * Vestirse 07:15–07:25, Desayunar 07:25–07:45. Noche (todos los días):
 * Pijama 20:20–20:25, hueco, Dientes 20:30–20:35.
 */
async function openChildDashboard(
  page: Page,
  time: number,
  template: TemplateId,
): Promise<void> {
  await page.clock.install({ time: time - 60_000 })
  await installAudioStub(page)
  await completeOnboarding(page)
  await page.getByRole('button', { name: es.templateNames[template] }).click()
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()
  await page.clock.pauseAt(time)
  await page.getByRole('button', { name: es.modeChild }).click()
}

test('inicio de tarea: jingle y después voz con el nombre, sin solaparse', async ({
  page,
}) => {
  await openChildDashboard(page, at(6, 55), 'morning-school')

  // 07:00 en punto: la primera tarea arranca y se anuncia.
  await page.clock.fastForward(5 * 60_000)
  await expect(page.getByRole('timer')).toContainText('10:00')

  await expect
    .poll(async () => await readSignals(page))
    .toEqual([
      // Jingle primero, voz después: la cola es secuencial, nunca solapa.
      { type: 'jingle', id: 'task-start' },
      // Voz por defecto: la primera es-* local del dispositivo (PRD §3).
      { type: 'tts', text: es.voiceTaskStart(es.taskNames.despertarse), voice: 'es-ES-local' },
    ])
})

test('pre-avisos: a 5 min habla, a 1 min solo suena, cada uno una vez', async ({
  page,
}) => {
  // Catch-up a las 07:00 exactas: anuncia la tarea en curso.
  await openChildDashboard(page, at(7, 0), 'morning-school')

  await expect
    .poll(async () => (await readSignals(page)).length)
    .toBe(2)

  // 07:05: pre-aviso mayor → jingle + «Quedan 5 minutos».
  await page.clock.fastForward(5 * 60_000)
  await expect
    .poll(async () => (await readSignals(page)).length)
    .toBe(4)

  // 07:09: pre-aviso menor → solo jingle, sin más voz.
  await page.clock.fastForward(4 * 60_000)
  await expect
    .poll(async () => await readSignals(page))
    .toEqual([
      { type: 'jingle', id: 'task-start' },
      { type: 'tts', text: es.voiceTaskStart(es.taskNames.despertarse), voice: 'es-ES-local' },
      { type: 'jingle', id: 'pre-warning' },
      { type: 'tts', text: es.voiceMinutesLeft(5), voice: 'es-ES-local' },
      { type: 'jingle', id: 'pre-warning' },
    ])
})

test('límite contiguo: la siguiente tarea arranca con UN solo inicio, sin doble señal', async ({
  page,
}) => {
  // 07:09:30: Despertarse con 30 s restantes (ambos pre-avisos ya vencidos).
  await openChildDashboard(page, at(7, 9, 30), 'morning-school')

  await expect
    .poll(async () => (await readSignals(page)).length)
    .toBe(2)

  // 07:10: Despertarse termina y Lavarse la cara empieza en el mismo
  // instante: su propia señal de inicio cubre el cambio.
  await page.clock.fastForward(30_000)

  await expect
    .poll(async () => await readSignals(page))
    .toEqual([
      { type: 'jingle', id: 'task-start' },
      { type: 'tts', text: es.voiceTaskStart(es.taskNames.despertarse), voice: 'es-ES-local' },
      // Contigua: jingle de inicio + voz, SIN task-change adicional.
      { type: 'jingle', id: 'task-start' },
      { type: 'tts', text: es.voiceTaskStart(es.taskNames['lavarse-la-cara']), voice: 'es-ES-local' },
    ])
})

test('hueco entre tareas: sonido de cambio y la siguiente arranca con su señal', async ({
  page,
}) => {
  // 20:24: Pijama (20:20–20:25) con 1 min restante: pre-avisos vencidos.
  await openChildDashboard(page, at(20, 24), 'night')

  await expect
    .poll(async () => (await readSignals(page)).length)
    .toBe(2)

  // 20:25: fin de ventana con hueco hasta 20:30 → sonido de cambio, sin voz.
  await page.clock.fastForward(60_000)
  await expect
    .poll(async () => (await readSignals(page)).length)
    .toBe(3)

  // 20:30: Dientes empieza con jingle y voz propios.
  await page.clock.fastForward(5 * 60_000)

  await expect
    .poll(async () => await readSignals(page))
    .toEqual([
      { type: 'jingle', id: 'task-start' },
      { type: 'tts', text: es.voiceTaskStart(es.taskNames['ponerse-el-pijama']), voice: 'es-ES-local' },
      // Hueco: fin de ventana → sonido de cambio.
      { type: 'jingle', id: 'task-change' },
      { type: 'jingle', id: 'task-start' },
      { type: 'tts', text: es.voiceTaskStart(es.taskNames['lavarse-los-dientes']), voice: 'es-ES-local' },
    ])
})

test('catch-up: anuncia la tarea en curso y silencia el aviso ya vencido', async ({
  page,
}) => {
  // 07:41: Desayunar (07:25–07:45) con 4 min restantes: el aviso de 5 ya pasó.
  await openChildDashboard(page, at(7, 41), 'morning-school')

  await expect
    .poll(async () => await readSignals(page))
    .toEqual([
      { type: 'jingle', id: 'task-start' },
      { type: 'tts', text: es.voiceTaskStart(es.taskNames.desayunar), voice: 'es-ES-local' },
    ])
  const signals = await readSignals(page)
  expect(
    signals.some((signal) => signal.text?.includes('Quedan')),
  ).toBe(false)
})

test('ajustes del padre: selector de voz con «Probar» y pre-avisos editables', async ({
  page,
}) => {
  await installAudioStub(page)
  await completeOnboarding(page)

  // La voz por defecto es la primera es-* local del dispositivo.
  const select = page.locator('#voice-select')
  await expect(select).toHaveValue('es-ES-local')
  await select.selectOption('es-MX-cloud')

  await page.getByRole('button', { name: es.voiceTest }).click()
  await expect
    .poll(async () => await readSignals(page))
    .toEqual([{ type: 'tts', text: es.voiceSample, voice: 'es-MX-cloud' }])

  // Pre-aviso 1: 5 → 6 minutos con el stepper.
  await page
    .getByRole('button', { name: es.warningMore })
    .nth(0)
    .click()

  // Persistencia real en IndexedDB (≤ 500 ms tras la edición).
  await expect
    .poll(async () => (await readIndexedDB(page)).settings)
    .toMatchObject({ ttsVoiceId: 'es-MX-cloud', warningsMin: [6, 1] })
})

test('en móvil el bloque de audio no desborda a la derecha', async ({ page }) => {
  const width = 360
  await installAudioStub(page)
  await page.setViewportSize({ width, height: 812 })
  await completeOnboarding(page)

  // Con voces es-* (stub) se renderiza el selector + «Probar», el caso ancho.
  await expect(page.locator('#voice-select')).toBeVisible()

  const documentWidth = await page.evaluate(
    () => document.documentElement.scrollWidth,
  )
  expect(documentWidth).toBeLessThanOrEqual(width)
})
