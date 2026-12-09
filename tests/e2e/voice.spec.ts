import { expect, test, type Page } from '@playwright/test'
import { es } from '../../src/i18n/es'
import { completeOnboarding } from './helpers'
import { installAudioStub } from './stubs'

interface VoiceEvent {
  text: string
  volume: number
  voice: string | null
}

interface VoiceSpec {
  voiceURI: string
  name: string
  lang: string
  localService: boolean
}

interface VoiceStub {
  events: VoiceEvent[]
  setVoices: (voices: VoiceSpec[]) => void
  setEmpty: (empty: boolean) => void
}

/**
 * Stub TTS con control del ciclo de voces de Android: arranca sin voces,
 * permite publicarlas (`voiceschanged`) y simular que `getVoices()` vuelve a
 * devolver `[]` en el instante de la señal. Se instala DESPUÉS del stub de
 * audio compartido para reemplazar su `speechSynthesis`.
 */
async function installVoiceStub(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const events: VoiceEvent[] = []
    const listeners: Array<() => void> = []
    let voices: VoiceSpec[] = []
    let forceEmpty = false

    const stub: VoiceStub = {
      events,
      setVoices: (next) => {
        voices = next
        for (const listener of listeners) listener()
      },
      setEmpty: (empty) => {
        forceEmpty = empty
      },
    }
    Object.assign(window, { __voice: stub })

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

    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => (forceEmpty ? [] : voices),
        speak: (utterance: FakeUtterance) => {
          events.push({
            text: utterance.text,
            volume: utterance.volume,
            voice: utterance.voice?.voiceURI ?? null,
          })
          utterance.onend?.()
        },
        cancel: () => {},
        addEventListener: (type: string, listener: () => void) => {
          if (type === 'voiceschanged') listeners.push(listener)
        },
        removeEventListener: (_type: string, listener: () => void) => {
          const index = listeners.indexOf(listener)
          if (index >= 0) listeners.splice(index, 1)
        },
      },
    })
  })
}

function readVoiceEvents(page: Page): Promise<VoiceEvent[]> {
  return page.evaluate(
    () =>
      (window as unknown as { __voice?: VoiceStub }).__voice?.events ?? [],
  )
}

/** Martes 2026-12-08 a las HH:MM locales. */
function at(hour: number, minute: number): number {
  const date = new Date(2026, 11, 8)
  date.setHours(hour, minute, 0, 0)
  return date.getTime()
}

/** Onboarding + plantilla de mañana, pausado a las 06:55 dentro de la gracia. */
async function openMorning(page: Page): Promise<void> {
  await page.clock.install({ time: at(6, 55) - 60_000 })
  await installAudioStub(page)
  await installVoiceStub(page)
  await completeOnboarding(page)
  await page
    .getByRole('button', { name: es.templateNames['morning-school'] })
    .click()
  await expect(page.getByText(es.saved, { exact: true })).toBeVisible()
  await page.clock.pauseAt(at(6, 55))
  await page.getByRole('button', { name: es.modeChild }).click()
}

test('el inicio de tarea habla aunque getVoices() vuelva vacío (Android)', async ({
  page,
}) => {
  await openMorning(page)

  // Android carga el motor TTS después del arranque y luego puede devolver []
  // de nuevo; la voz es-* ya quedó cacheada por `voiceschanged`.
  await page.evaluate(() => {
    const stub = (window as unknown as { __voice: VoiceStub }).__voice
    stub.setVoices([
      {
        voiceURI: 'es-ES-local',
        name: 'Spanish local',
        lang: 'es-ES',
        localService: true,
      },
    ])
    stub.setEmpty(true)
  })

  await page.clock.fastForward(5 * 60_000)
  await expect(page.getByRole('timer')).toContainText('10:00')

  await expect
    .poll(async () => {
      const events = await readVoiceEvents(page)
      return events
        .filter((event) => event.volume > 0)
        .map((event) => event.text)
    })
    .toContain(es.voiceTaskStart(es.taskNames.despertarse))
})

test('el primer gesto ceba speechSynthesis una sola vez', async ({ page }) => {
  await installAudioStub(page)
  await installVoiceStub(page)
  await page.goto('/')
  await expect(page.locator('#onboarding-pin')).toBeVisible()

  const silentCalls = async () =>
    (await readVoiceEvents(page)).filter((event) => event.volume === 0)

  // Sin gesto no hay cebado (el motor sigue bloqueado hasta el primer toque).
  expect(await silentCalls()).toHaveLength(0)

  await page.mouse.click(8, 8)
  expect(await silentCalls()).toHaveLength(1)

  // Un segundo toque no repite el cebado.
  await page.mouse.click(8, 8)
  expect(await silentCalls()).toHaveLength(1)
})
