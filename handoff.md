# Handoff — siguiente sesión

- **Fecha**: 2026-12-08
- **Repo**: `/home/elijah/Documents/Projects/rutimer`
- **Branch**: `main`
- **Estado**: limpio, todo empujado.
- **Issues cerrados**: #1–#5.
- **Issue siguiente**: #6 — «Señales: jingles + TTS + animaciones» (desbloqueada; #7–#11 siguen detrás).

## Skills obligatorios

- **`karpathy-guidelines`**: cargar al iniciar sesión (el ID funciona; si falla, leer `.opencode/skills/karpathy-guidelines/SKILL.md` y aplicar sus 4 reglas).
- **`caveman`**: activar cuando el usuario lo pida o cuando el contexto lo permita.

## Qué hay hecho (hasta #5)

1. **PWA shell + onboarding + gate** (#1–#2) — Vite/React/TS/Tailwind, PWA offline, tokens cartoon, i18n único, PIN SHA-256+salt, 12 avatares. ADR-0001/0002.
2. **Biblioteca + plantillas** (#3) — 28 tareas (`suggestedMinutes`), «Mañana colegio» y «Rutina de noche», `TaskIcon` (28 SVG), `TimePicker` −5/+5, `DayChips`. ADR-0003.
3. **Editor completo** (#4) — drag manual (pointer events), badges de solape/conflicto, CRUD de tareas en store (optimista + put), `src/lib/routines.ts` puro con 18 tests. ADR-0003 actualizado.
4. **ExecutionEngine + dashboard niño sin audio** (#5) — commits `d2aeb99…3a13bed`:
   - `src/lib/engine.ts` (PURO + vitest 25): `resolveActiveRoutine` (día asignado hoy O ayer lineal, gracia ±30 sobre `routineSpan`, empate → la que empezó antes), `resolveTaskAt` (ventana `[inicio, fin)`, solapes → gana la que empezó después), `nextTaskInRoutine`, `nextRoutineToday`, `formatCountdown` mm:ss, `dateKey`/`minutesSinceMidnight` (DST-seguro: minutos contra medianoche local real, nunca `+1440` fijo).
   - `src/hooks/useExecutionEngine.ts`: `setInterval(1000)` que RECALCULA desde `Date.now()` cada tick + tick inmediato en `visibilitychange`; `ensureDayLog` idempotente crea el `DayLog` del día con `session.startedAt` = inicio programado (no el momento de abrir).
   - `ChildMode.tsx`: avatar + saludo, icono de tarea `w-[40vw]`, rango `HH:MM – HH:MM`, anillo circular mm:ss (`role="timer"` en el div contenedor, NO en el svg), barra de progreso de la tarea (`role="progressbar"`); estados: tarea en curso, pre-inicio/hueco («¡Prepárate! Viene:» + cuenta atrás), gracia posterior («¡Rutina terminada!»), idle (próxima rutina de hoy o mensaje sin hora).
   - E2E con `page.clock` (4 tests): `install` 1 min antes del objetivo → `pauseAt` exacto → `fastForward` (deja el reloj pausado → aserciones mm:ss deterministas). El reloj SOBREVIVE a `page.reload()`.
   - ADR-0004. Suite: vitest **43/43**, E2E **21/21**.

## Estructura actual

```
src/
├── App.tsx                 # Shell + boot + navegación
├── components/
│   ├── AddTaskForm.tsx     # Icono → nombre pre-relleno → hora
│   ├── Avatar.tsx
│   ├── ChildMode.tsx       # DASHBOARD: anillo mm:ss, progreso, idle
│   ├── DayChips.tsx / Logo.tsx / ModeButton.tsx / PinInput.tsx
│   ├── OnboardingFlow.tsx / ParentGate.tsx / ParentMode.tsx
│   ├── RoutineCard.tsx     # Drag + avisos + delete + AddTaskForm
│   ├── TaskIcon.tsx        # 28 SVG (aria-hidden, decorativo)
│   ├── TaskRow.tsx / TimePicker.tsx  # −5/+5 + input HH:MM tecleable (flechas ±5, Enter/blur valida, inválido revierte)
├── data/                   # avatars (12) · tasks (28) · templates (2)
├── db/database.ts           # Dexie: children/routines/dayLogs/settings
├── hooks/useExecutionEngine.ts  # Loop 1 Hz + ensureDayLog
├── lib/
│   ├── engine.ts           # PURO: resolver rutina/tarea/countdown (25 tests)
│   ├── pin.ts / routines.ts    # puros
├── stores/app.ts           # + ensureDayLog (idempotente)
├── i18n/es.ts              # TODOS los textos (claves child*)
└── types.ts
src/lib/*.test.ts           # vitest 43
tests/e2e/                  # 21: onboarding(4) template(5) editor(8) dashboard(4)
docs/adr/000{1..4}-*.md     # 0004 = engine anclado a Date.now()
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

## Notas técnicas para #6 (señales)

- El motor YA dispara los cambios de tarea (recompute por tick): #6 debe DETECTAR transiciones (comparar tarea en curso con el tick anterior, p. ej. `useRef` del último `task.id`) y encolar señales jingle → TTS secuencial (nunca solapar, PRD §3). Web Audio para jingles CC0 en `/public/audio`, `speechSynthesis` para voz `es-*`.
- `useTTS` ya viaja en cada `RoutineTask` (true por defecto); `Settings.volumes {sfx, voice}` y `warningsMin: [5,1]` ya existen y son editables en ParentMode.
- Degradación elegante: sin voz `es-*` o TTS bloqueado (iOS PWA) → jingle + animación cumplen; aviso en modo padre. Frases TTS centralizadas (i18n-ready): «¡Hora de {tarea}!», «Quedan {min} minutos».
- El estado silenciado del OS: si `navigator.userActivation`/volume no suena, resaltar la animación (PRD US-5).
- Pre-avisos 5/1 min antes del fin: el motor ya expone `remainingMs`; comparar contra `warningsMin` con un set de ya-disparados por tarea.
- E2E de audio: no asertar sonido real; asertar que la cola de señales se marca como disparada (o mockear `speechSynthesis`/AudioContext con `page.exposeFunction`/init script). El timing sigue siendo `page.clock` (patrón de #5 en `child-dashboard.spec.ts`).

## Riesgos y notas

- **`.opencode/opencode.json`**: el harness lo reescribe y otro proceso lo restaura; usa `git add` con rutas explícitas, nunca `-A` (en #5 no dio guerra).
- `loadSettings()` no crea fila por defecto (solo al terminar onboarding).
- Playwright usa Chromium del cache local; si el puerto 4173 queda ocupado: `lsof -ti :4173 | xargs kill`.
- Mi modelo no lee imágenes; pantallazos de #4 en `/tmp/opencode/editor-*.png` (pueden haber caducado).
- Gotchas E2E vigentes: `scrollIntoViewIfNeeded()` antes de drags; `es.taskNames` duplicadas entre rutinas rompen `.filter({ hasText })` en strict mode (scopear por tarjeta); `savedAt` («Guardado») hay que esperarlo antes de recargar; **las horas del picker son `value` de un `<input>`**: asertar con `toHaveValue` sobre `getByRole('textbox')`, NO con `getByText`/`toContainText`.
- Rutinas guardadas por código pre-#4 (sin `durationMinutes`) se auto-reparan al arrancar (`normalizeRoutine` + `bulkPut` una vez); test de regresión en `time-entry.spec.ts`.
- `npm run test:unit` (vitest) y `npm run test:e2e` (build + playwright) son las dos suites; mantener ambas verdes.

## Verificación estándar (toda issue)

1. `npm run build`
2. `npm run test:unit` (hoy 55/55)
3. `npm run test:e2e` (hoy 23/23)
4. Flujo manual en `npm run preview`
5. `git status` limpio al final; commitear/empujar; marcar checkboxes + comentario ≤ 3 líneas en la issue.

## Últimos commits

- `fix: repair pre-duration-snapshot routines at boot` (+ `feat: keyboard time entry in time picker`)
- `feat: pure execution engine resolution with unit tests`
- `feat: 1 Hz engine hook with idempotent day log session`
- `feat: live child dashboard with countdown ring and progress`
- `test: e2e child dashboard coverage with mocked clock`
- `docs: ADR-0004 execution engine anchored to system clock`
