# Handoff — siguiente sesión

- **Fecha**: 2026-12-08
- **Repo**: `/home/elijah/Documents/Projects/rutimer`
- **Branch**: `main`
- **Estado**: limpio, todo empujado.
- **Issues cerrados**: #1–#7, #12.
- **Issue siguiente**: #8 (siguen #9–#11).

## Skills obligatorios

- **`karpathy-guidelines`**: cargar al iniciar sesión (el ID funciona; si falla, leer `.opencode/skills/karpathy-guidelines/SKILL.md` y aplicar sus 4 reglas).
- **`caveman`**: activar cuando el usuario lo pida o cuando el contexto lo permita.

## Qué hay hecho (hasta #7)

1. **PWA shell + onboarding + gate** (#1–#2) — Vite/React/TS/Tailwind, PWA offline, tokens cartoon, i18n único, PIN SHA-256+salt, 12 avatares. ADR-0001/0002.
2. **Biblioteca + plantillas** (#3) — 28 tareas (`suggestedMinutes`), «Mañana colegio» (8 tareas, 07:00–08:05, L–V) y «Rutina de noche» (6 tareas, 19:30–21:05, todos los días), `TaskIcon` (28 SVG), `TimePicker` −5/+5, `DayChips`. ADR-0003.
3. **Editor completo** (#4) — drag manual (pointer events), badges de solape/conflicto, CRUD de tareas en store (optimista + put), `src/lib/routines.ts` puro. ADR-0003 actualizado.
4. **ExecutionEngine + dashboard niño** (#5) — `src/lib/engine.ts` puro (DST-seguro), `useExecutionEngine` 1 Hz anclado a `Date.now()`, `ChildMode` con anillo mm:ss y progreso, E2E con `page.clock` que sobrevive `page.reload()`. ADR-0004.
5. **Señales: jingles + TTS + animaciones** (#6) — `src/lib/signals.ts` (PURO + 18 tests): `detectSignals`/`signalToCues`; `src/lib/audio.ts`: cola FIFO global (jingle → voz, nunca solapa); `useSignals` → pulso de animaciones; Modo Padre: selector de voz + steppers de avisos. ADR-0005.
6. **«¡Hecho!» + estrellas + registro diario** (#7) — commits `e82fc54…fda20ec`:
   - `src/lib/completion.ts` (PURO + 16 tests): aceptación de una tarea = su ventana + la de la siguiente (la última solo la propia); `markableTaskAt` (gana la más reciente sin marcar que cubre `now`), `inferMissed` (`missed` al vencer la aceptación; `untracked` si venció antes de que la sesión observara la rutina), `starsEarned`. `midnightEpoch` ahora exportado de `engine.ts`.
   - Store: `dayLog` en estado (cargado por `ensureDayLog`, que además anota `activeRoutineSeenAt`), `markTask` (optimista + put, idempotente por tarea) y `applyMissedEntries`.
   - `ChildMode`: botón «¡Hecho!» `h-[60vh] w-full` (≥ 25 % del área visible), `navigator.vibrate?.(50)`, estrella vuela al contador (`animate-star-fly`), contador ⭐ del día junto al avatar; celebración = `celebration.wav` + TTS `voiceWellDone` vía `enqueueCues` (cola global reutilizada). `missed` sin penalización visual; el reloj nunca se detiene.
   - E2E `done-button.spec.ts` (5): a tiempo (área, ⭐, celebración, persistencia tras recarga, reloj independiente), tarde en hueco (sin estrella/celebración), anterior acepta hasta fin de la ventana siguiente (dos pulsaciones), missed sin penalización, catch-up untracked (8 entries a las 08:10).
7. **Despliegue de pruebas en GitHub Pages** (#12) — commits `8000d9c…6845df7`: repo ahora **público**; `.github/workflows/deploy-pages.yml` (push a `main` + `workflow_dispatch`) → `npm ci` + build con `GITHUB_PAGES=true` (base `/rutimer/`) → Pages (`build_type: workflow`). Manifest `start_url`/`scope` derivan de la base; `audio.ts` fetchea jingles con `import.meta.env.BASE_URL`; el SW usa URLs relativas (válido bajo cualquier base). URL: `https://elijahizar.github.io/rutimer/` (despliegue verde en ~45 s).

## Estructura actual

```
src/
├── App.tsx                 # Shell + boot + navegación
├── components/
│   ├── AddTaskForm.tsx / Avatar.tsx / DayChips.tsx / Logo.tsx
│   ├── ChildMode.tsx       # Dashboard: anillo + «¡Hecho!» + contador ⭐ + estrella voladora
│   ├── ModeButton.tsx / PinInput.tsx / OnboardingFlow.tsx
│   ├── ParentGate.tsx / ParentMode.tsx   # + selector voz/«Probar»/steppers avisos
│   ├── RoutineCard.tsx / TaskIcon.tsx / TaskRow.tsx / TimePicker.tsx
├── data/                   # avatars (12) · tasks (28) · templates (2)
├── db/database.ts          # Dexie: children/routines/dayLogs/settings
├── hooks/
│   ├── useExecutionEngine.ts   # Loop 1 Hz + ensureDayLog (+ seenAt)
│   ├── useSignals.ts           # Detección tick a tick + cola + pulso de animación
│   └── useVoices.ts            # Voces es-* con voiceschanged
├── lib/
│   ├── engine.ts / routines.ts / pin.ts        # puros
│   ├── completion.ts       # PURO: aceptación/marcado/missed/untracked (16 tests)
│   ├── signals.ts          # PURO: detección + cues (18 tests)
│   ├── voices.ts           # PURO: filtro es-* + default localService
│   └── audio.ts            # Web Audio + TTS + cola FIFO (enqueueCues/enqueueSignal)
├── stores/app.ts           # + dayLog/activeRoutineSeenAt/markTask/applyMissedEntries
├── i18n/es.ts              # TODOS los textos (+ doneButton, childStarsLabel, voiceWellDone…)
└── types.ts
public/audio/*.wav          # 6 jingles (regenerar: npm run gen:jingles)
src/lib/*.test.ts           # vitest 94
tests/e2e/                  # 34: onboarding(4) template(5) editor(8) time-entry(2) dashboard(4) signals(6) done(5)
docs/adr/000{1..5}-*.md     # 0005 = señales/jingles/cola
.github/workflows/deploy-pages.yml   # Pages: build GITHUB_PAGES=true → despliegue en push a main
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
- Repo público desde #12 (necesario para Pages en plan free).

## Notas técnicas del marcado («¡Hecho!», ya implementado en #7)

- Semántica de registro: PRD §4 (`on_time|late|missed|skipped`, `untracked`, `starsAwarded` 0|1); «tarde» = marcado dentro de la ventana de la SIGUIENTE tarea; la `DayLog` ya existe (`ensureDayLog` idempotente). La señal `task_start` ya dispara al entrar en la siguiente tarea, y `missed` se infiere de ventanas pasadas sin marcar.
- El motor ya expone `currentTask`/ventanas; para saber si la tarea anterior sigue aceptando «Hecho» usa `markableTaskAt` de `lib/completion.ts` (aceptación = ventana propia + la de la siguiente; la última solo la propia).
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
- **Nuevos gotchas de #7**:
  - **El stub de `signals.spec.ts` llama `utterance.onended?.()` (typo latente por `onend`)**: allí enmascarado porque cada `fastForward` dispara el tope de seguridad de 4 s de `speak` y drena la cola. `done-button.spec.ts` usa el stub correcto (`onend`); si un spec nuevo aserte señales SIN fastForward, usa ese patrón.
  - Ventanas REALES de las plantillas (no resúmenes de memoria): mañana = 8 tareas 07:00–08:05 (Salir 08:00–08:05); noche = 6 tareas 19:30–21:05 (Cenar 19:30–20:00, Bañarse 20:00–20:20). Al abrir tarde, las vencidas aparecen como `missed untracked` en las expectativas.
  - Botón `h-[60vh] w-full`: con `h-[50vh]` el área quedaba a ~0.1 % del AC ≥ 25 % (height flaky 334.7 vs 360 según scrollbar); 60 vh da margen.
  - Reloj PAUSADO: los `setTimeout` de la app (flash de 2 s, estrella de 700 ms) nunca expiran hasta un `fastForward`; útil para asertos de animación.
- **Gotchas de #12 (Pages)**:
  - Pages exige repo público en plan free (hecho); `build_type: workflow` ya activado por API.
  - Base de Pages por env `GITHUB_PAGES=true` — jamás hardcodear `/rutimer/` fuera de `vite.config.ts`; en runtime usar `import.meta.env.BASE_URL` (el fetch de jingles ya lo hace).
  - El SW genera URLs relativas (válido bajo cualquier base); el manifest deriva `start_url`/`scope` de la base.
- `npm run test:unit` (vitest) y `npm run test:e2e` (build + playwright) son las dos suites; mantener ambas verdes.

## Verificación estándar (toda issue)

1. `npm run build`
2. `npm run test:unit` (hoy 94/94)
3. `npm run test:e2e` (hoy 34/34)
4. Flujo manual en `npm run preview` (o en https://elijahizar.github.io/rutimer/)
5. `git status` limpio al final; commitear/empujar; marcar checkboxes + comentario ≤ 3 líneas en la issue.

## Últimos commits

- `feat: pure task marking logic with acceptance windows`
- `feat: daily log state with done marking and missed inference`
- `feat: child done button with stars and celebration`
- `test: e2e done button coverage`
- `feat: conditional pages base for github pages deploy`
- `ci: deploy production build to github pages`
