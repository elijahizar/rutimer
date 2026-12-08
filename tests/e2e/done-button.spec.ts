import { expect, test, type Page } from '@playwright/test'
import type { TemplateId } from '../../src/data/templates'
import { es } from '../../src/i18n/es'
import { completeOnboarding, readIndexedDB } from './helpers'

/**
 * E2E del «¡Hecho!» (#7): marcado a tiempo / tarde / missed, estrellas y
 * registro en IndexedDB. Mismo patrón de reloj y stub de audio que
 * `signals.spec.ts`; los jingles se deducen por tamaño de WAV.
 *
 * Ventanas reales de las plantillas (ver `src/data/templates.ts`):
 * Mañana (L–V): Despertarse 07:00–07:10, Lavarse la cara 07:10–07:15,
 * Vestirse 07:15–07:25, Desayunar 07:25–07:45, Dientes 07:45–07:50,
 * Zapatos 07:50–07:55, Mochila 07:55–08:00, Salir 08:00–08:05.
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
        // Jingle instantáneo: la cola avanza al siguiente cue sin esperar.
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
        // `onend` (no `onended`): el stub resuelve la voz al instante para
        // que la cola avance también con el reloj de Playwright en pausa.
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

/** Martes 2026-12-08 (L–V) a las HH:MM:SS locales. */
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

/** Id de la tarea con ese nombre en la rutina del niño. */
async function taskIdByName(
  page: Page,
  taskName: string,
): Promise<string | undefined> {
  const snapshot = await readIndexedDB(page)
  return snapshot.routines[0].tasks.find((task) => task.name === taskName)?.id
}

test('a tiempo: «¡Hecho!» gigante celebra con estrella y persiste tras recarga', async ({
  page,
}) => {
  await openChildDashboard(page, at(7, 2), 'morning-school')
  await expect
    .poll(async () => (await readIndexedDB(page)).dayLogs.length)
    .toBe(1)

  // Botón gigante: ≥ 25 % del área visible (AC #7).
  const done = page.getByRole('button', { name: es.doneButton })
  await expect(done).toBeVisible()
  const box = await done.boundingBox()
  const viewport = page.viewportSize() ?? { width: 1280, height: 720 }
  expect(box!.width * box!.height).toBeGreaterThanOrEqual(
    0.25 * viewport.width * viewport.height,
  )

  await done.click()

  // Micro-celebración: estrella vuela hacia el contador, que marca 1.
  await expect(page.locator('.animate-star-fly')).toBeVisible()
  await expect(page.getByText(es.childStarsLabel(1))).toBeVisible()

  // Celebración encolada tras el anuncio: jingle → voz, sin solape.
  await expect
    .poll(async () => await readSignals(page))
    .toEqual([
      { type: 'jingle', id: 'task-start' },
      { type: 'tts', text: es.voiceTaskStart(es.taskNames.despertarse), voice: 'es-ES-local' },
      { type: 'jingle', id: 'celebration' },
      { type: 'tts', text: es.voiceWellDone('Mateo'), voice: 'es-ES-local' },
    ])

  // Registro en IndexedDB con la hora real de marcado.
  const despertarseId = await taskIdByName(page, es.taskNames.despertarse)
  await expect
    .poll(async () => (await readIndexedDB(page)).dayLogs[0].entries)
    .toEqual([
      {
        taskId: despertarseId,
        status: 'on_time',
        markedAt: at(7, 2),
        untracked: false,
        starsAwarded: 1,
      },
    ])

  // Marcada la tarea, el botón desaparece (nada más acepta «Hecho» a las 07:02).
  await expect(done).toBeHidden()

  // Recarga: el contador y el registro sobreviven (IndexedDB, no memoria).
  await page.reload()
  await expect(page.getByText(es.childStarsLabel(1))).toBeVisible()
  const afterReload = await readIndexedDB(page)
  expect(afterReload.dayLogs[0].entries).toHaveLength(1)

  // El reloj avanza siempre a la hora fija, independiente del marcado.
  await page.clock.fastForward(8 * 60_000)
  await expect(
    page.getByRole('heading', { name: es.taskNames['lavarse-la-cara'] }),
  ).toBeVisible()
})

test('tarde en el hueco: sin estrella ni celebración; la siguiente sí gana estrella', async ({
  page,
}) => {
  // 20:26: hueco tras Pijama (20:20–20:25); Dientes empieza a las 20:30.
  // Cenar y Bañarse ya vencieron antes de abrir → missed untracked.
  await openChildDashboard(page, at(20, 26), 'night')

  const done = page.getByRole('button', { name: es.doneButton })
  await expect(done).toBeVisible()
  await done.click()

  // Tarde: entrada sin estrella, contador a cero y sin celebración.
  const cenarId = await taskIdByName(page, es.taskNames.cenar)
  const banarseId = await taskIdByName(page, es.taskNames.banarse)
  const pijamaId = await taskIdByName(page, es.taskNames['ponerse-el-pijama'])
  await expect
    .poll(async () => (await readIndexedDB(page)).dayLogs[0].entries)
    .toEqual([
      { taskId: cenarId, status: 'missed', untracked: true, starsAwarded: 0 },
      { taskId: banarseId, status: 'missed', untracked: true, starsAwarded: 0 },
      {
        taskId: pijamaId,
        status: 'late',
        markedAt: at(20, 26),
        untracked: false,
        starsAwarded: 0,
      },
    ])
  await expect(page.getByText(es.childStarsLabel(0))).toBeVisible()
  expect(await readSignals(page)).toEqual([])

  // 20:30: Dientes arranca y el «Hecho!» vuelve a contar a tiempo.
  await page.clock.fastForward(4 * 60_000)
  await expect(
    page.getByRole('heading', { name: es.taskNames['lavarse-los-dientes'] }),
  ).toBeVisible()
  await done.click()

  await expect(page.getByText(es.childStarsLabel(1))).toBeVisible()
  const dientesId = await taskIdByName(page, es.taskNames['lavarse-los-dientes'])
  await expect
    .poll(async () => (await readIndexedDB(page)).dayLogs[0].entries)
    .toEqual([
      { taskId: cenarId, status: 'missed', untracked: true, starsAwarded: 0 },
      { taskId: banarseId, status: 'missed', untracked: true, starsAwarded: 0 },
      {
        taskId: pijamaId,
        status: 'late',
        markedAt: at(20, 26),
        untracked: false,
        starsAwarded: 0,
      },
      {
        taskId: dientesId,
        status: 'on_time',
        markedAt: at(20, 30),
        untracked: false,
        starsAwarded: 1,
      },
    ])
})

test('la tarea anterior acepta «Hecho» hasta el fin de la ventana de la siguiente', async ({
  page,
}) => {
  // 20:31: Dientes en curso y Pijama sin marcar (acepta hasta 20:35).
  // Cenar y Bañarse vencieron antes de abrir → missed untracked.
  await openChildDashboard(page, at(20, 31), 'night')

  const done = page.getByRole('button', { name: es.doneButton })
  await expect(done).toBeVisible()

  // Primera pulsación: la tarea en curso (Dientes) a tiempo, con estrella.
  await done.click()
  await expect(page.getByText(es.childStarsLabel(1))).toBeVisible()

  // Segunda pulsación: la anterior (Pijama) tarde, sin estrella.
  await done.click()
  const cenarId = await taskIdByName(page, es.taskNames.cenar)
  const banarseId = await taskIdByName(page, es.taskNames.banarse)
  const pijamaId = await taskIdByName(page, es.taskNames['ponerse-el-pijama'])
  const dientesId = await taskIdByName(page, es.taskNames['lavarse-los-dientes'])
  await expect
    .poll(async () => (await readIndexedDB(page)).dayLogs[0].entries)
    .toEqual([
      { taskId: cenarId, status: 'missed', untracked: true, starsAwarded: 0 },
      { taskId: banarseId, status: 'missed', untracked: true, starsAwarded: 0 },
      {
        taskId: dientesId,
        status: 'on_time',
        markedAt: at(20, 31),
        untracked: false,
        starsAwarded: 1,
      },
      {
        taskId: pijamaId,
        status: 'late',
        markedAt: at(20, 31),
        untracked: false,
        starsAwarded: 0,
      },
    ])

  // Con todo marcado, el botón desaparece aunque quede gracia de rutina.
  await expect(done).toBeHidden()
})

test('ventana vencida sin marcar: entrada missed sin penalización visual', async ({
  page,
}) => {
  // 07:12: Lavarse la cara en curso; Despertarse (aceptación hasta 07:15) sin marcar.
  await openChildDashboard(page, at(7, 12), 'morning-school')

  const done = page.getByRole('button', { name: es.doneButton })
  await expect(done).toBeVisible()

  // Sin marcar: al vencer la aceptación (07:15) se infiere `missed`.
  await page.clock.fastForward(4 * 60_000)
  const despertarseId = await taskIdByName(page, es.taskNames.despertarse)
  await expect
    .poll(async () => (await readIndexedDB(page)).dayLogs[0].entries)
    .toEqual([
      {
        taskId: despertarseId,
        status: 'missed',
        untracked: false,
        starsAwarded: 0,
      },
    ])

  // Sin penalización visual: contador a cero y la rutina sigue su curso.
  await expect(page.getByText(es.childStarsLabel(0))).toBeVisible()
  await expect(page.getByRole('timer')).toBeVisible()
  await expect(done).toBeVisible()
})

test('catch-up: tareas vencidas antes de abrir la app quedan missed untracked', async ({
  page,
}) => {
  // 08:10: dentro de la gracia posterior (span 07:00–08:05, gracia hasta 08:35).
  await openChildDashboard(page, at(8, 10), 'morning-school')

  await expect(page.getByText(es.childRoutineDone)).toBeVisible()

  const despertarseId = await taskIdByName(page, es.taskNames.despertarse)
  await expect
    .poll(async () => (await readIndexedDB(page)).dayLogs[0].entries)
    .toHaveLength(8)

  // Las 8 tareas vencieron antes de abrir la app: missed + untracked, sin estrellas.
  const entries = (await readIndexedDB(page)).dayLogs[0].entries
  for (const entry of entries) {
    expect(entry.status).toBe('missed')
    expect(entry.untracked).toBe(true)
    expect(entry.starsAwarded).toBe(0)
  }
  expect(entries.some((entry) => entry.taskId === despertarseId)).toBe(true)

  // Nada acepta «Hecho»: sin botón y sin estrellas.
  await expect(page.getByText(es.childStarsLabel(0))).toBeVisible()
  await expect(
    page.getByRole('button', { name: es.doneButton }),
  ).toBeHidden()
})
