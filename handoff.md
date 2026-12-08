# Handoff — siguiente sesión

- **Fecha**: 2026-12-08
- **Repo**: `/home/elijah/Documents/Projects/rutimer`
- **Branch**: `main`
- **Estado**: limpio, todo empujado.
- **Issues cerrados**: #1–#6.
- **Issue siguiente**: #7 — «¡Hecho!» + estrellas + registro diario» (desbloqueada; #8–#11 siguen detrás).

## Skills obligatorios

- **`karpathy-guidelines`**: cargar al iniciar sesión (el ID funciona; si falla, leer `.opencode/skills/karpathy-guidelines/SKILL.md` y aplicar sus 4 reglas).
- **`caveman`**: activar cuando el usuario lo pida o cuando el contexto lo permita.

## Qué hay hecho (hasta #6)

1. **PWA shell + onboarding + gate** (#1–#2) — Vite/React/TS/Tailwind, PWA offline, tokens cartoon, i18n único, PIN SHA-256+salt, 12 avatares. ADR-0001/0002.
2. **Biblioteca + plantillas** (#3) — 28 tareas (`suggestedMinutes`), «Mañana colegio» y «Rutina de noche», `TaskIcon` (28 SVG), `TimePicker` −5/+5, `DayChips`. ADR-0003.
3. **Editor completo** (#4) — drag manual (pointer events), badges de solape/conflicto, CRUD de tareas en store (optimista + put), `src/lib/routines.ts` puro. ADR-0003 actualizado.
4. **ExecutionEngine + dashboard niño** (#5) — `src/lib/engine.ts` puro (DST-seguro), `useExecutionEngine` 1 Hz anclado a `Date.now()`, `ChildMode` con anillo mm:ss y progreso, E2E con `page.clock` que sobrevive `page.reload()`. ADR-0004.
5. **Señales: jingles + TTS + animaciones** (#6) — commits `d2f3b4d…7951218`:
   - `scripts/gen-jingles.mjs` → 6 WAV chiptune ≤1.2 s en `/public/audio` (task-start, pre-warning, task-change, celebration, goal-reached, bonus); SW precachea (`globPatterns` con `wav`).
   - `src/lib/signals.ts` (PURO + 18 tests): `detectSignals` (transición viva o catch-up → `task_start`; umbral cruzado → `warning` con dedup `dayKey:taskId:min`; umbrales ya vencidos al observar se silencian; `prev≠null ∧ next=null` → `task_end`, sin doble señal en límites contiguos) y `signalToCues` (jingle → voz, en orden; `useTTS:false` degrada a jingle). Voz solo en el umbral MAYOR de pre-aviso.
   - `src/lib/audio.ts`: cola FIFO global (nunca solapa), Web Audio (resume tras gesto), `speak` con voz `es-*` (`src/lib/voices.ts`: default = primera `localService`), tope de seguridad para iOS sin `onend`.
   - `useSignals` (refs, no estado) → pulso para animaciones: entrada `animate-enter` (ease-out, nunca < 40 vw) y flash del anillo en pre-avisos.
   - Modo Padre: selector de voz con «Probar», aviso sin voces es-*, steppers de `warningsMin`; store `setVoiceId`/`setWarnings` optimistas.
   - E2E `signals.spec.ts` (6): stub de `AudioContext`/`speechSynthesis` graba en `window.__signals`; jingles identificados por tamaño de archivo (mapa `JINGLE_BYTES` en el spec).
   - ADR-0005. Suite: vitest **78/78**, E2E **29/29**.

## Estructura actual

```
src/
├── App.tsx                 # Shell + boot + navegación
├── components/
│   ├── AddTaskForm.tsx / Avatar.tsx / DayChips.tsx / Logo.tsx
│   ├── ChildMode.tsx       # Dashboard: anillo mm:ss + animate-enter + flash pre-aviso
│   ├── ModeButton.tsx / PinInput.tsx / OnboardingFlow.tsx
│   ├── ParentGate.tsx / ParentMode.tsx   # + selector voz/«Probar»/steppers avisos
│   ├── RoutineCard.tsx / TaskIcon.tsx / TaskRow.tsx / TimePicker.tsx
├── data/                   # avatars (12) · tasks (28) · templates (2)
├── db/database.ts          # Dexie: children/routines/dayLogs/settings
├── hooks/
│   ├── useExecutionEngine.ts   # Loop 1 Hz + ensureDayLog
│   ├── useSignals.ts           # Detección tick a tick + cola + pulso de animación
│   └── useVoices.ts            # Voces es-* con voiceschanged
├── lib/
│   ├── engine.ts / routines.ts / pin.ts   # puros
│   ├── signals.ts          # PURO: detección + cues (18 tests)
│   ├── voices.ts           # PURO: filtro es-* + default localService
│   └── audio.ts            # Web Audio + TTS + cola FIFO secuencial
├── stores/app.ts           # + setVoiceId/setWarnings/ensureDayLog
├── i18n/es.ts              # TODOS los textos (+ voiceTaskStart, voiceMinutesLeft…)
└── types.ts
public/audio/*.wav          # 6 jingles (regenerar: npm run gen:jingles)
scripts/gen-jingles.mjs
src/lib/*.test.ts           # vitest 78
tests/e2e/                  # 29: onboarding(4) template(5) editor(8) time-entry(2) dashboard(4) signals(6)
docs/adr/000{1..5}-*.md     # 0005 = señales/jingles/cola
```

## Reglas no negociables

- Sin backend, sin cuentas, sin sync. Sin push. IndexedDB, no `localStorage`.
- Horas fijas por tarea (minutos desde medianoche, enteros).
- Público 4–8 años: iconos grandes, voz, sin penalizaciones visuales.
- Solo español, todo texto en `src/i18n/es.ts`. Tokens solo en `src/index.css`.
- Modo Niño separado del Modo Padre, con parental gates.
- CSP estricta, sin CDN, sin `eval`, sin `any` nuevo.
- Commits pequeños, convencionales, en inglés, directo a `main`.
- No modificar `docs/PRD.md`; no cerrar/editar issues que no sean la tuya.

## Notas técnicas para #7 («¡Hecho!» + estrellas + registro)

- El botón «¡Hecho!» va en `ChildMode.tsx`; al marcar: vibración (`navigator.vibrate(50)`) + micro-celebración + `celebration.wav` (ya bundled; encolar con `enqueueSignal` o llamar `playJingle('celebration', settings.volumes.sfx)` + `speak` si quieres voz «¡Muy bien, {nombre}!» — frase nueva en i18n).
- Semántica de registro: PRD §4 (`on_time|late|missed|skipped`, `untracked`, `starsAwarded` 0|1); «tarde» = marcado dentro de la ventana de la SIGUIENTE tarea; la `DayLog` ya existe (`ensureDayLog` idempotente). La señal `task_start` ya dispara al entrar en la siguiente tarea, y `missed` se infiere de ventanas pasadas sin marcar.
- El motor ya expone `currentTask`/ventanas; para saber si la tarea anterior sigue aceptando «Hecho» usa `resolveTaskAt` sobre la rutina activa (ventana de la anterior vs `now`).
- La cola de audio es global y secuencial: si «Hecho!» celebra mientras suena otra señal, se encola sin solapar.

## Riesgos y notas

- **`.opencode/opencode.json`**: el harness lo reescribe y otro proceso lo restaura; usa `git add` con rutas explícitas, nunca `-A`.
- `loadSettings()` no crea fila por defecto (solo al terminar onboarding).
- Playwright usa Chromium del cache local; si el puerto 4173 queda ocupado: `lsof -ti :4173 | xargs kill`.
- Mi modelo no lee imágenes; pantallazos previos en `/tmp/opencode/` pueden haber caducado.
- Gotchas E2E vigentes: `scrollIntoViewIfNeeded()` antes de drags; `es.taskNames` duplicadas entre rutinas rompen `.filter({ hasText })` (scopear por tarjeta); `savedAt` («Guardado») hay que esperarlo antes de recargar; las horas del picker son `value` de un `<input>`: asertar con `toHaveValue`.
- **Nuevos gotchas de #6**:
  - Stubear `speechSynthesis` exige `Object.defineProperty` (accessor de solo lectura en `Window`); `AudioContext` sí va con asignación normal.
  - El spec de señales deduce el jingle por tamaño de WAV (`JINGLE_BYTES`): si regeneras jingles, actualiza el mapa.
  - Animaciones del icono de tarea: NUNCA escalar por debajo de 1 (AC icono ≥ 40 vw); el bezier con overshoot (`--ease-spring`) rebaja el valor final ~0.04 % y rompe el aserto → `animate-enter` usa `ease-out`.
  - `getByText('NaN')` (anti-regresión de time-entry) casa subcadenas case-insensitive: cuidado con textos que concatenen «…rutina» + «No…» en el mismo contenedor.
  - Sinvoces es-* en Chromium headless: la tarjeta de audio muestra el aviso de degradación (esperado).
- `npm run test:unit` (vitest) y `npm run test:e2e` (build + playwright) son las dos suites; mantener ambas verdes.

## Verificación estándar (toda issue)

1. `npm run build`
2. `npm run test:unit` (hoy 78/78)
3. `npm run test:e2e` (hoy 29/29)
4. Flujo manual en `npm run preview`
5. `git status` limpio al final; commitear/empujar; marcar checkboxes + comentario ≤ 3 líneas en la issue.

## Últimos commits

- `feat: synthesize bundled jingle library with SW precache`
- `feat: pure signal detection with sequential cue mapping`
- `feat: sequential audio signal queue with child dashboard animations`
- `feat: parent voice selector and warning timing settings`
- `test: e2e signal coverage with stubbed audio`
- `docs: ADR-0005 signals jingles and sequential queue`
- `fix: ease-out entrance keeps icon at or above 40vw during animation`
