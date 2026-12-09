# ADR 0005 — Señales: jingles sintetizados in-repo y cola secuencial

- **Estado**: Aceptado
- **Fecha**: 2026-12-08
- **Issues**: #6
- **Reemplaza a**: ninguna
- **Reemplazada por**: ninguna

## Contexto

La issue #6 introduce el subsistema de señales del dashboard (PRD §3, US-5):
al iniciar tarea → animación + jingle + TTS con el nombre; pre-avisos a 5 y
1 min del fin (configurables); fin de ventana → sonido de cambio. Requisitos
duros:

- **Cola secuencial**: jingle → voz, nunca solapados (PRD §4).
- **Señal audible ≤ 2 s** tras el disparo (PRD §1).
- Jingles **bundled sin red** (6–8 señales cortas, licencia CC0).
- **Degradación elegante** sin voz `es-*` o con TTS bloqueado (iOS PWA):
  jingle + animación cumplen; aviso claro en modo padre.
- El motor (#5) ya recalcula cada tick desde `Date.now()`; las señales deben
  DETECTAR transiciones comparando ticks, no acumular estado propio.

Además, el entorno de desarrollo no tiene `ffmpeg`, y las descargas de
Pixabay/Freesound (fuentes CC0 sugeridas por el PRD) exigen scraping con 403
o API key: la descarga fiable de audio CC0 externo no era reproducible.

## Decisión

1. **Jingles sintetizados en el repo** (`scripts/gen-jingles.mjs`, patrón de
   `gen:icons`): 6 melodías chiptune ≤ 1.2 s escritas como WAV mono 44.1 kHz
   en `/public/audio` (inicio, pre-aviso, cambio, celebración, meta, extra).
   El script está commiteado junto a los WAV: regenerables y deterministas.
   La licencia es la del propio proyecto (equivalente práctico a CC0: obra
   propia generada por código, sin terceros). El SW las precachea
   (`globPatterns` añade `wav`): offline total.
2. **Detección pura** (`src/lib/signals.ts`): `detectSignals(prev, next,
   warningsMin, dayKey, fired)` compara dos ticks del motor y devuelve las
   señales + las claves de aviso a marcar. Reglas:
   - Tarea nueva (transición viva **o catch-up al abrir/recargar**) →
     `task_start`: jingle + «¡Hora de {tarea}!».
   - Cruce de umbral → `warning`; el umbral MAYOR lleva voz («Quedan N
     minutos»), los demás solo jingle + animación (menos empacho de voz).
   - Umbrales ya vencidos al observar la tarea por primera vez se silencian:
     nunca se oye «quedan 5 min» si quedan 2.
   - `prev ≠ null ∧ next = null` → `task_end` (hueco o cierre de rutina). Si
     la siguiente empieza en el mismo instante, su `task_start` ya cubre el
     cambio: **sin doble señal** en límites contiguos.
3. **Cola FIFO global** (`src/lib/audio.ts`): cada señal se expande a cues
   (jingle → tts) y se reproduce tras la anterior. Jingles ≤ 1.2 s por
   construcción → la voz arranca ≤ 2 s tras el disparo.
4. **Interpretación del silencio del OS**: el estado de silencio del
   dispositivo no es observable desde la web. Se interpreta como «volumen
   0 no reproduce y la animación se refuerza»: con `volumes.sfx/voice` a 0
   las cues se descartan y el pulso visual (`useSignals` → flash del anillo,
   entrada animada por tarea) sigue cumpliendo (US-5).
5. **Voz por defecto**: la primera `es-*` con `localService: true`
   (`src/lib/voices.ts`, PRD §3); selector con «Probar» en modo padre y
   persistencia en `settings.ttsVoiceId`.

## Alternativas descartadas

- **Descargar jingles CC0 externos** (Pixabay/Freesound): no reproducible en
  este entorno (403/API key), selección auditiva imposible para el agente, y
  binarios opacos en el repo.
- **Sintetizar en runtime con Web Audio**: evita los archivos, pero el PRD
  exige biblioteca bundled en `/public/audio` (identidad sonora estable y
  cacheable por el SW).
- **Voz en todos los pre-avisos**: empacho de TTS al final de cada tarea; se
  decide voz solo en el umbral mayor.
- **Silenciar el catch-up**: se decide anunciar la tarea en curso al abrir
  (incl. recarga): el niño que llega a media rutina sabe dónde está.

## Consecuencias

### Positivas

- Biblioteca de audio 100 % regenerable, sin licencias de terceros ni red.
- Detección pura testeable (18 tests) y cola verificable por orden de cues.
- E2E sin audio real: el stub graba reproducciones en `window.__signals` y
  el timing sigue siendo `page.clock`.

### Costes y riesgos

- WAV pesa más que OGG (~420 KB en total, sin encoder disponible); aceptable
  para 6 archivos precacheados una vez.
- El stub E2E deduce el jingle por tamaño de archivo: regenerar los WAV
  exige actualizar el mapa del spec (falla en verde, aviso visible).
- La política de autoplay puede dejar el `AudioContext` suspendido hasta el
  primer gesto: en el flujo real, entrar al Modo Niño ES el gesto.
- Android puede devolver `getVoices()` vacío y bloquear `speechSynthesis` en
  lanzamientos en frío de la PWA: la lista `es-*` se cachea (y se refresca con
  `voiceschanged`) y el motor se ceba con una locución muda en el primer
  gesto (`pointerdown`/`keydown`) — #17.

## Verificación

- `npm run test:unit` — detección pura, reglas de supresión, cues (78/78).
- `npm run test:e2e` — 6 tests de señales con reloj falso: orden secuencial,
  voz por defecto local, aviso único 5/1, contiguo sin doble señal, hueco
  con cambio, catch-up con supresión, ajustes del padre (29/29).
- Escucha manual en `npm run preview` (checklist de audio por plataforma del
  PRD §3 queda para el dispositivo real).

## Historial

- 2026-12-08: aceptado con la issue #6.
- 2026-12-09: caché de voces y cebado de `speechSynthesis` en el primer gesto
  para Android (#17).
