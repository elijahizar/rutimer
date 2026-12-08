/**
 * Sintetiza la biblioteca de jingles de Rutimer (`public/audio/*.wav`).
 *
 * Melodías cortas (≤ 1.2 s) generadas por código: licencia propia del
 * proyecto (equivalente a CC0, ver ADR-0005), sin dependencias ni red.
 * Ejecutar: `npm run gen:jingles`.
 */
import { mkdirSync, writeFileSync } from 'node:fs'

const SAMPLE_RATE = 44_100

/** Semitonos desde C4; el índice 0 = C4 (261.63 Hz). */
const NOTE_SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

function noteHz(note) {
  const [, pitch, octave] = /^(C|D|E|F|G|A|B)(\d)$/.exec(note)
  const semitones = NOTE_SEMITONES[pitch] + (Number(octave) - 4) * 12
  return 261.625565 * 2 ** (semitones / 12)
}

/**
 * Añade una nota a `buffer`: onda con armónicos impares (sabor chiptune
 * suave) y envolvente ataque-decaimiento para evitar clics.
 */
function addNote(buffer, note, startSec, durSec, gain = 0.5) {
  const freq = noteHz(note)
  const start = Math.round(startSec * SAMPLE_RATE)
  const length = Math.round(durSec * SAMPLE_RATE)
  for (let i = 0; i < length; i += 1) {
    const t = i / SAMPLE_RATE
    const attack = Math.min(1, t / 0.012)
    const decay = (1 - i / length) ** 1.6
    const wave =
      Math.sin(2 * Math.PI * freq * t) +
      0.35 * Math.sin(4 * Math.PI * freq * t) +
      0.12 * Math.sin(6 * Math.PI * freq * t)
    buffer[start + i] += gain * attack * decay * (wave / 1.47)
  }
}

/** `[nota, inicioSeg, duraciónSeg, ganancia?]` por elemento. */
function render(notes) {
  const totalSec = Math.max(...notes.map(([, start, dur]) => start + dur))
  const buffer = new Float32Array(Math.ceil(totalSec * SAMPLE_RATE))
  for (const [note, start, dur, gain] of notes) {
    addNote(buffer, note, start, dur, gain)
  }
  return buffer
}

/** WAV PCM 16-bit mono con cabecera RIFF. */
function toWav(samples) {
  const bytes = new Uint8Array(44 + samples.length * 2)
  const view = new DataView(bytes.buffer)
  const ascii = (offset, text) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i))
  }
  ascii(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  ascii(8, 'WAVE')
  ascii(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, SAMPLE_RATE, true)
  view.setUint32(28, SAMPLE_RATE * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  ascii(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  for (let i = 0; i < samples.length; i += 1) {
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32_767, true)
  }
  return bytes
}

/** Biblioteca de 6 señales (PRD §3): inicio, pre-aviso, cambio, celebración, meta, extra. */
const JINGLES = {
  // Arpegio ascendente luminoso: «¡empezamos!».
  'task-start': [
    ['C5', 0.0, 0.14],
    ['E5', 0.12, 0.14],
    ['G5', 0.24, 0.14],
    ['C6', 0.36, 0.55, 0.6],
    ['E5', 0.36, 0.55, 0.2],
    ['G5', 0.36, 0.55, 0.3],
  ],
  // «din-din» suave: aviso sin sobresaltar.
  'pre-warning': [
    ['E5', 0.0, 0.12],
    ['E5', 0.2, 0.12],
    ['C6', 0.4, 0.2, 0.35],
  ],
  // Descanso breve: «tarea siguiente».
  'task-change': [
    ['G5', 0.0, 0.13],
    ['E5', 0.12, 0.13],
    ['C5', 0.24, 0.4, 0.55],
  ],
  // Fanfarria de logro (para «¡Hecho!», issue #7).
  celebration: [
    ['C5', 0.0, 0.1],
    ['C5', 0.12, 0.1],
    ['C5', 0.24, 0.1],
    ['E5', 0.36, 0.14],
    ['G5', 0.48, 0.6, 0.6],
  ],
  // Meta semanal cumplida (issue #9): fanfarria grande.
  'goal-reached': [
    ['C5', 0.0, 0.1],
    ['E5', 0.1, 0.1],
    ['G5', 0.2, 0.1],
    ['C6', 0.3, 0.16],
    ['G5', 0.44, 0.14],
    ['C6', 0.56, 0.55, 0.65],
    ['E6', 0.56, 0.55, 0.35],
  ],
  // Destello corto de botón/celebración pequeña.
  bonus: [
    ['C6', 0.0, 0.1],
    ['G6', 0.08, 0.35, 0.55],
  ],
}

mkdirSync('public/audio', { recursive: true })
for (const [id, notes] of Object.entries(JINGLES)) {
  const out = `public/audio/${id}.wav`
  writeFileSync(out, toWav(render(notes)))
  console.log(`✓ ${out}`)
}
