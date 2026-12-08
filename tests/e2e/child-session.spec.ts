import { expect, test, type Page } from '@playwright/test'
import type { TemplateId } from '../../src/data/templates'
import { es } from '../../src/i18n/es'
import { completeOnboarding, readIndexedDB } from './helpers'

/**
 * E2E del Modo Niño completo (#8): selector de perfiles, pausa/saltar tras
 * gate rápido de multiplicación y restauración de sesión por niño. Mismo
 * patrón de reloj y stub de audio que `done-button.spec.ts`.
 *
 * Ventanas reales de las plantillas (ver `src/data/templates.ts`):
 * Mañana (L–V): Despertarse 07:00–07:10, Lavarse la cara 07:10–07:15.
 * Noche (todos los días): Cenar 19:30–20:00, Bañarse 20:00–20:20,
 * Pijama 20:20–20:25, Dientes 20:30–20:35, Cuento 20:40–20:55.
 */

interface SignalEvent {
  type: 'jingle' | 'tts'
  id?: string
  text?: string
  voice?: string
}

const JINGLE_BYTES: Record<string, string> = {
  '80306': 'task-start',
  '52966': 'pre-warning',
  '56492': 'task-change',
  '95300': 'celebration',
  '97948': 'goal-reached',
  '37970': 'bonus',
}

async function installAudioStub(page: Page): Promise<void> {
  await page.addInitScript((jingleBytes) => {
    const signals: Array<Record<string, string>> = []
    Object.assign(window, { __signals: signals })

    class FakeBufferSource {
      buffer: { id: string } | null = null
      onended: (() => void) | null = null
      connect() {
        return { connect() {} }
      }
      start() {
        signals.push({ type: 'jingle', id: this.buffer?.id ?? 'unknown' })
        this.onended?.()
      }
    }

    class FakeAudioContext {
      state = 'running'
      destination = {}
      resume() {
        return Promise.resolve()
      }
      decodeAudioData(buffer: ArrayBuffer) {
        const id = jingleBytes[String(buffer.byteLength)] ?? 'unknown'
        return Promise.resolve({ id, duration: 0.6 })
      }
      createBufferSource() {
        return new FakeBufferSource()
      }
      createGain() {
        return { gain: { value: 1 }, connect() {} }
      }
    }
    Object.assign(window, { AudioContext: FakeAudioContext })

    class FakeUtterance {
      text: string
      volume = 1
      lang = ''
      voice: { voiceURI: string } | null = null
      onend: (() => void) | null = null
      onerror: (() => void) | null = null
      constructor(text: string) {
        this.text = text
      }
    }
    Object.assign(window, { SpeechSynthesisUtterance: FakeUtterance })

    const fakeVoices = [
      { voiceURI: 'es-ES-local', name: 'Spanish Local', lang: 'es-ES', localService: true },
      { voiceURI: 'es-MX-cloud', name: 'Spanish MX', lang: 'es-MX', localService: false },
    ]
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => fakeVoices,
        speak: (utterance: {
          text: string
          voice: { voiceURI: string } | null
          onend: (() => void) | null
        }) => {
          signals.push({
            type: 'tts',
            text: utterance.text,
            voice: utterance.voice?.voiceURI ?? '',
          })
          utterance.onend?.()
        },
        cancel() {},
        addEventListener() {},
        removeEventListener() {},
      },
    })
  }, JINGLE_BYTES)
}

async function readSignals(page: Page): Promise<SignalEvent[]> {
  return page.evaluate(
    () =>
      (window as unknown as { __signals?: SignalEvent[] }).__signals ?? [],
  )
}

/** Martes 2026-12-08 (noche: todos los días) a las HH:MM:SS locales. */
function at(hour: number, minute: number, second = 0): number {
  const date = new Date(2026, 11, 8)
  date.setHours(hour, minute, second, 0)
  return date.getTime()
}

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

/** Resuelve el gate rápido de multiplicación leyendo la pregunta de la UI. */
async function solveQuickGate(page: Page): Promise<void> {
  const question = await page
    .getByText(/^¿Cuánto es \d+ × \d+\?$/)
    .textContent()
  const [a, b] = question!.match(/\d+/g)!.map(Number)
  await page.locator('#quick-gate-answer').fill(String(a * b))
  await page.getByRole('button', { name: es.quickGateSubmit }).click()
}

/** Alta de un segundo/tercer perfil desde el Modo Padre. */
async function addChild(
  page: Page,
  name: string,
  avatarName: string,
): Promise<void> {
  // El formulario es un <details>: solo se abre si está cerrado.
  if (await page.locator('#new-child-name').isHidden()) {
    await page.getByText(es.addChildTitle).click()
  }
  await page.locator('#new-child-name').fill(name)
  await page
    .getByRole('button', { name: avatarName, exact: true })
    .first()
    .click()
  await page.getByRole('button', { name: es.addChildSubmit }).click()
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()
}

test('varios niños activos: selector de avatares que recuerda y restaura la sesión', async ({
  page,
}) => {
  // Mateo (recordado) se queda SIN rutina: Lucía y Sofía tienen la de noche.
  await page.clock.install({ time: at(20, 31) - 60_000 })
  await completeOnboarding(page)
  await addChild(page, 'Lucía', es.avatarNames.luna)
  await addChild(page, 'Sofía', es.avatarNames.fresa)

  // Aplica «Rutina de noche» a Lucía y a Sofía (Mateo se queda sin rutina).
  // El orden de perfiles en Dexie es por UUID: se scopea por tarjeta.
  for (const name of ['Lucía', 'Sofía']) {
    await page
      .locator('div.shadow-cartoon')
      .filter({ hasText: name })
      .getByRole('button', { name: es.templateNames.night })
      .click()
    await expect(page.getByText(es.saved, { exact: true })).toBeVisible()
  }

  const snapshot = await readIndexedDB(page)
  const routines = snapshot.routines.filter(
    (routine) => routine.templateId === 'night',
  )
  expect(routines).toHaveLength(2)
  const mateoId = snapshot.children.find(
    (child) => child.name === 'Mateo',
  )?.id
  expect(routines.some((routine) => routine.childId === mateoId)).toBe(false)

  // 20:31: Lucía y Sofía en ventana; el recordado (Mateo) no está activo
  // → selector con los dos avatares activos, sin Mateo.
  await page.clock.pauseAt(at(20, 31))
  await page.getByRole('button', { name: es.modeChild }).click()

  await expect(page.getByText(es.childPickerTitle)).toBeVisible()
  await expect(
    page.getByRole('button', { name: es.childPickProfile('Lucía') }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: es.childPickProfile('Sofía') }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: es.childPickProfile('Mateo') }),
  ).toHaveCount(0)

  // Selección → dashboard de Lucía; el recordado persiste en IndexedDB.
  await page.getByRole('button', { name: es.childPickProfile('Lucía') }).click()
  await expect(page.getByText(es.childHello('Lucía'))).toBeVisible()
  const selected = await readIndexedDB(page)
  expect(selected.settings?.lastChildId).toBe(
    selected.children.find((child) => child.name === 'Lucía')?.id,
  )

  // Reabrir en la misma ventana restaura la sesión: sigue Lucía.
  await page.reload()
  await expect(page.getByText(es.childHello('Lucía'))).toBeVisible()
  await expect(page.getByText(es.childPickerTitle)).toBeHidden()

  // Cambio manual de perfil desde el dashboard.
  await page.getByRole('button', { name: es.switchChild }).click()
  await expect(page.getByText(es.childPickerTitle)).toBeVisible()
  await page.getByRole('button', { name: es.childPickProfile('Sofía') }).click()
  await expect(page.getByText(es.childHello('Sofía'))).toBeVisible()
})

test('un solo niño activo: su dashboard directo, sin selector ni UI de edición', async ({
  page,
}) => {
  await openChildDashboard(page, at(20, 31), 'night')

  await expect(page.getByText(es.childHello('Mateo'))).toBeVisible()
  await expect(page.getByText(es.childPickerTitle)).toBeHidden()
  await expect(page.getByRole('button', { name: es.switchChild })).toBeHidden()

  // El dashboard del niño no expone ninguna UI de edición (AC #7).
  await expect(page.getByRole('button', { name: es.addTask })).toBeHidden()
  await expect(page.getByText(es.routineDaysLabel)).toBeHidden()

  // La tarea en curso a las 20:31 es Dientes (20:30–20:35).
  await expect(
    page.getByRole('heading', { name: es.taskNames['lavarse-los-dientes'] }),
  ).toBeVisible()
})

test('pausa: congela reloj y señales, se restaura al reabrir y continúa exacta', async ({
  page,
}) => {
  // 07:02: Despertarse en curso (07:00–07:10) con 8:00 en el anillo.
  await openChildDashboard(page, at(7, 2), 'morning-school')

  const timer = page.getByRole('timer')
  await expect
    .poll(async () => (await readSignals(page)).length)
    .toBe(2)
  const frozenCountdown = await timer.textContent()
  expect(frozenCountdown).toBe('08:00')

  // Gate rápido: respuesta errónea no pausa; la correcta sí.
  await page.getByRole('button', { name: es.pauseRoutine }).click()
  await page.locator('#quick-gate-answer').fill('1')
  await page.getByRole('button', { name: es.quickGateSubmit }).click()
  await expect(page.getByText(es.quickGateError)).toBeVisible()
  await expect(page.getByText(es.routinePaused)).toBeHidden()

  await solveQuickGate(page)
  await expect(page.getByText(es.routinePaused)).toBeVisible()

  // El reloj queda congelado: ni la cuenta atrás ni las señales avanzan
  // (a las 07:05 debería sonar el pre-aviso de 5 min y no suena).
  await page.clock.fastForward(20 * 60_000)
  await expect(timer).toHaveText('08:00')
  expect(await readSignals(page)).toHaveLength(2)
  const dayLogs = await readIndexedDB(page)
  expect(dayLogs.dayLogs[0].entries).toHaveLength(0)
  expect(dayLogs.dayLogs[0].session.pausedAt).toBe(at(7, 2))

  // Reabrir en pausa restaura la sesión congelada del niño: el stub de
  // audio arranca vacío y NINGUNA señal se repite mientras dura la pausa.
  await page.reload()
  await expect(page.getByText(es.routinePaused)).toBeVisible()
  await expect(timer).toHaveText('08:00')
  expect(await readSignals(page)).toHaveLength(0)

  // Reanudar (sin gate) restaura el estado exacto: continúa desde las
  // 07:02 efectivas y el pre-aviso vence al cruzar las 07:05 efectivas.
  await page.getByRole('button', { name: es.resumeRoutine }).click()
  await expect(page.getByText(es.routinePaused)).toBeHidden()

  // 07:22 real → 07:05 efectivo: pre-aviso de 5 minutos.
  await page.clock.fastForward(3 * 60_000)
  await expect
    .poll(async () => await readSignals(page))
    .toEqual([
      { type: 'jingle', id: 'pre-warning' },
      { type: 'tts', text: es.voiceMinutesLeft(5), voice: 'es-ES-local' },
    ])

  // 07:25 real → 07:15 efectivo: vence la aceptación de Despertarse
  // (hasta el fin de Lavarse la cara) → missed inferido, sin penalización.
  await page.clock.fastForward(10 * 60_000)
  const snapshot = await readIndexedDB(page)
  const despertarseId = snapshot.routines[0].tasks.find(
    (task) => task.name === es.taskNames.despertarse,
  )?.id
  await expect
    .poll(async () => (await readIndexedDB(page)).dayLogs[0].entries)
    .toEqual([
      expect.objectContaining({
        taskId: despertarseId,
        status: 'missed',
        starsAwarded: 0,
      }),
    ])
})

test('saltar tarea tras gate rápido: skipped sin estrella y el reloj sigue', async ({
  page,
}) => {
  await openChildDashboard(page, at(7, 2), 'morning-school')

  await page.getByRole('button', { name: es.skipTask }).click()
  await expect(page.getByText(es.quickGateTitle)).toBeVisible()
  await solveQuickGate(page)

  // La tarea queda `skipped`: sin estrella y sin celebración.
  await expect(page.getByText(es.childStarsLabel(0))).toBeVisible()
  expect(await readSignals(page)).toHaveLength(2)
  const snapshot = await readIndexedDB(page)
  const despertarseId = snapshot.routines[0].tasks.find(
    (task) => task.name === es.taskNames.despertarse,
  )?.id
  await expect
    .poll(async () => (await readIndexedDB(page)).dayLogs[0].entries)
    .toEqual([
      {
        taskId: despertarseId,
        status: 'skipped',
        markedAt: at(7, 2),
        untracked: false,
        starsAwarded: 0,
      },
    ])

  // Nada más acepta «Hecho» a las 07:02 y el reloj nunca se detiene.
  await expect(page.getByRole('button', { name: es.doneButton })).toBeHidden()
  await expect(page.getByRole('timer')).toBeVisible()

  // Persiste tras recargar.
  await page.reload()
  const afterReload = await readIndexedDB(page)
  expect(afterReload.dayLogs[0].entries).toHaveLength(1)
  expect(afterReload.dayLogs[0].entries[0].status).toBe('skipped')

  // Salir del Modo Niño a edición exige el PIN completo, no el gate rápido.
  await page.getByRole('button', { name: es.modeParent }).click()
  await expect(page.getByText(es.parentGateIntro)).toBeVisible()
  await expect(page.getByText(es.quickGateTitle)).toBeHidden()
})
