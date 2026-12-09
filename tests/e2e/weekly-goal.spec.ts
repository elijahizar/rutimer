import { expect, test, type Page } from '@playwright/test'
import { es } from '../../src/i18n/es'
import {
  completeOnboarding,
  readIndexedDB,
  unlockParentMode,
  PIN,
} from './helpers'

/**
 * E2E de la semana estelar (#9): meta + premio configurables, progreso y
 * celebración única en el dashboard, chips de estrellas/racha/mejor,
 * registro de hoy con «Sin seguimiento» y grid día × tarea en el padre.
 *
 * Noche (todos los días): Cenar 19:30–20:00, Bañarse 20:00–20:20,
 * Pijama 20:20–20:25, Dientes 20:30–20:35, Cuento 20:40–20:55.
 * A las 20:31: Dientes en curso; Cenar y Bañarse vencieron sin abrir
 * (missed untracked) y Pijama sigue dentro de su aceptación (hasta 20:35).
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

/** Martes 2026-12-08 (semana del lunes 07) a las HH:MM locales. */
function at(hour: number, minute: number): number {
  const date = new Date(2026, 11, 8)
  date.setHours(hour, minute, 0, 0)
  return date.getTime()
}

/** Onboarding + meta de 1 estrella con premio + rutina de noche. */
async function setupWithGoal(
  page: Page,
  reward: string,
): Promise<void> {
  await page.clock.install({ time: at(20, 31) - 60_000 })
  await installAudioStub(page)
  await completeOnboarding(page)

  await page.getByRole('button', { name: es.goalMore }).click()
  await expect(page.getByText(es.goalStarsValue(1))).toBeVisible()
  await page.getByLabel(es.weekRewardLabel).fill(reward)
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()

  await page.getByRole('button', { name: es.templateNames.night }).click()
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()
}

test('meta semanal: progreso visible y celebración única con confeti y voz', async ({
  page,
}) => {
  const reward = 'parque el sábado'
  await setupWithGoal(page, reward)
  await page.clock.pauseAt(at(20, 31))
  await page.getByRole('button', { name: es.modeChild }).click()

  // Progreso hacia la meta y premio, visibles para el niño.
  await expect(page.getByText(es.childGoalProgress(0, 1))).toBeVisible()
  await expect(page.getByText(es.childGoalReward(reward))).toBeVisible()

  // La estrella de Dientes alcanza la meta de 1: celebración especial.
  await page.getByRole('button', { name: es.doneButton }).click()

  await expect(page.getByText(es.goalCelebrationTitle)).toBeVisible()
  await expect(page.locator('.animate-confetti-fall').first()).toBeVisible()
  await expect(page.getByText(es.childGoalProgress(1, 1))).toBeVisible()

  // Cola global: anuncio → celebración del «Hecho» → meta, sin solaparse.
  await expect
    .poll(async () => await readSignals(page))
    .toEqual([
      { type: 'jingle', id: 'task-start' },
      { type: 'tts', text: es.voiceTaskStart(es.taskNames['lavarse-los-dientes']), voice: 'es-ES-local' },
      { type: 'jingle', id: 'celebration' },
      { type: 'tts', text: es.voiceWellDone('Mateo'), voice: 'es-ES-local' },
      { type: 'jingle', id: 'goal-reached' },
      { type: 'tts', text: es.voiceGoalReached(reward), voice: 'es-ES-local' },
    ])

  // El marcador persiste (una fiesta por semana): tras recargar no repite.
  await expect
    .poll(async () => (await readIndexedDB(page)).children[0].goalCelebratedWeek)
    .toBe('2026-12-07')
  await page.reload()
  await expect(page.getByText(es.goalCelebrationTitle)).toBeHidden()
  await expect(page.getByText(es.childGoalProgress(1, 1))).toBeVisible()

  // La reapertura vuelve a anunciar la tarea en curso (como siempre),
  // pero la meta NO repite su celebración: solo el anuncio, sin goal-reached.
  await expect
    .poll(async () => await readSignals(page))
    .toEqual([
      { type: 'jingle', id: 'task-start' },
      { type: 'tts', text: es.voiceTaskStart(es.taskNames['lavarse-los-dientes']), voice: 'es-ES-local' },
    ])

  // El contador se reinicia solo el lunes 00:00: la semana siguiente
  // empieza de cero (derivado del calendario, sin contadores guardados).
  const toNextMonday = 5 * 86_400_000 + 3 * 3_600_000 + 34 * 60_000
  await page.clock.fastForward(toNextMonday)
  await expect(page.getByText(es.childGoalProgress(0, 1))).toBeVisible()
  await expect(page.getByText(es.goalCelebrationTitle)).toBeHidden()
})

test('resumen del padre: chips de semana, registro de hoy y grid día × tarea', async ({
  page,
}) => {
  await setupWithGoal(page, 'cine')
  await page.clock.pauseAt(at(20, 31))
  await page.getByRole('button', { name: es.modeChild }).click()

  // Dientes a tiempo: 1 estrella; Cenar y Bañarse quedaron missed
  // untracked al abrir tarde; Pijama aún acepta pero no se marca.
  await page.getByRole('button', { name: es.doneButton }).click()
  await expect(
    page.getByText(es.childStarsLabel(1), { exact: true }),
  ).toBeVisible()

  await unlockParentMode(page)

  // Chips: estrellas de la semana, racha actual y mejor racha.
  await expect(page.getByText(es.weekStarsChip(1))).toBeVisible()
  await expect(page.getByText(es.weekStreakChip(1), { exact: true })).toBeVisible()
  await expect(page.getByText(es.weekBestChip(1))).toBeVisible()

  // Registro de hoy: hora real de marcado y «Sin seguimiento» para las
  // ventanas que pasaron sin la app abierta (catch-up no penaliza).
  await expect(page.getByText(es.dayLogTitle)).toBeVisible()
  await expect(
    page.getByText(`${es.logStatusLabels.on_time} · ${es.logMarkedAt('20:31')}`),
  ).toBeVisible()
  await expect(page.getByText(es.untrackedLabel)).toHaveCount(2)

  // Grid día × tarea: cabecera + una fila por tarea registrada hoy.
  const grid = page.getByRole('table', { name: es.weekGridLabel })
  await expect(grid).toBeVisible()
  await expect(grid.getByRole('row')).toHaveCount(4)

  // Persistencia real en IndexedDB (≤ 500 ms tras cada edición).
  const snapshot = await readIndexedDB(page)
  expect(snapshot.children[0].weeklyGoalStars).toBe(1)
  expect(snapshot.children[0].goalRewardText).toBe('cine')
  expect(snapshot.dayLogs[0].entries).toHaveLength(3)
})

test('meta desactivada con 0: sin progreso en el dashboard y editor persistente', async ({
  page,
}) => {
  await page.clock.install({ time: at(20, 31) - 60_000 })
  await completeOnboarding(page)

  // Por defecto la meta está apagada; el premio se guarda igual.
  await expect(page.getByText(es.goalOff)).toBeVisible()
  await page.getByLabel(es.weekRewardLabel).fill('chucherías')
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()

  await page.getByRole('button', { name: es.templateNames.night }).click()
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()

  // Dashboard sin meta: nada de progreso ni celebración.
  await page.clock.pauseAt(at(20, 31))
  await page.getByRole('button', { name: es.modeChild }).click()
  await expect(page.getByText(es.childGoalProgress(0, 1))).toBeHidden()
  await expect(page.getByText(es.goalCelebrationTitle)).toBeHidden()
  await page.getByRole('button', { name: es.doneButton }).click()
  await expect(page.getByText(es.childStarsLabel(1))).toBeVisible()
  await expect(page.getByText(es.goalCelebrationTitle)).toBeHidden()

  // El editor persiste tras recargar (IndexedDB, no memoria).
  await page.reload()
  await unlockParentMode(page)
  await expect(page.getByLabel(es.weekRewardLabel)).toHaveValue('chucherías')
  await expect(page.getByText(es.goalOff)).toBeVisible()

  // Subir la meta a 2: el progreso del niño vuelve a aparecer.
  await page.getByRole('button', { name: es.goalMore }).click()
  await page.getByRole('button', { name: es.goalMore }).click()
  await expect(page.getByText(es.goalStarsValue(2))).toBeVisible()
  await page.getByRole('button', { name: es.modeChild }).click()
  await expect(page.getByText(es.childGoalProgress(1, 2))).toBeVisible()

  // El PIN sigue siendo el único camino de vuelta a edición.
  await page.getByRole('button', { name: es.modeParent }).click()
  await expect(page.getByText(es.parentGateIntro)).toBeVisible()
  await page.locator('#parent-gate-pin').fill(PIN)
  await page.getByRole('button', { name: es.parentGateSubmit }).click()
  await expect(page.getByText(es.parentIntro)).toBeVisible()
})
