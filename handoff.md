# Handoff — sesión #11

- **Fecha**: 2026-12-09 · **Repo**: `/home/elijah/Documents/Projects/rutimer` · **Branch**: `main`, limpio, todo empujado.
- **Cerradas**: #1–#10. **Siguiente**: #11 (HITL dispositivos reales, SIN código).
- **Verificación estándar** (si hubiera código): `npm run build` → `npm run test:unit` (hoy 123/123) → `npm run test:e2e` (hoy 46/46, incluye build) → flujo manual en `npm run preview` → commitear/empujar, marcar checkboxes + comentario ≤ 3 líneas.
- ⚠️ `npx playwright test` sirve el `dist` **sin rebuild**: tras editar código, `npm run build` primero (o usa `npm run test:e2e`). Un dist obsoleto produce fallos fantasma (React #185).

## #11 — HITL dispositivos reales (sin código)

Fuente: issue #11. Deploy ya activo: **https://elijahizar.github.io/rutimer/** (push a `main` → CI ~45 s).

Preparar y ejecutar checklist demoable en tablet real + familia (PRD §6):

1. PWA instalable (A2HS) y offline total: modo avión → la app carga y conserva datos.
2. Jingles + TTS es-* suenan en el dispositivo (probar volumen voz/sfx desde la tarjeta Audio).
3. Wake lock mantiene la pantalla durante una tarea en curso; al ocultar/volver a la pestaña se recupera. Si el navegador no soporta la API, la tarjeta Audio muestra la instrucción fija.
4. Pausa y saltar tarea con gates de multiplicación (Modo Niño → botones de padre).
5. Selector de perfiles con 2 niños (rutina simultánea → píldora de cambio).
6. Restauración de sesión tras recargar a mitad de rutina (mantiene pausa y progreso).
7. IndexedDB sobrevive recargas y días (estrellas, racha, meta).
8. «Desactivar hoy» en una rutina real (enfermedad/feriado) y verificar que no auto-arranca.

Si algo falla en el dispositivo real: NO arreglar en caliente — abrir issue nueva con repro y dejar que la trate una sesión de código.

## Gotchas vigentes (cada uno costó una depuración)

- **Plantilla noche tiene 6.ª tarea** «Ir a dormir» 21:00–21:05: span real 19:30–21:05, gracia hasta **21:35** (la lista de 5 tareas de la v10 del handoff estaba incompleta → fallo fantasma en el e2e de wake lock). Las ventanas completas: Cenar 19:30–20:00, Bañarse 20:00–20:20, Pijama 20:20–20:25, Dientes 20:30–20:35, Cuento 20:40–20:55, Ir a dormir 21:00–21:05.
- **`page.clock` tras `pauseAt`**: `fastForward` avanza exacto pero el reloj queda **pausado** (no corre en tiempo real); `Date.now()` en `page.evaluate` devuelve ISO en **UTC** ( TZ local = UTC+1 en este host). Para diagnosticar la vista, lee `document.body.innerText`, no el reloj.
- **Stub de wake lock** (`tests/e2e/stubs.ts`): `installWakeLockStub` define `navigator.wakeLock` por init script y expone SOLO contadores (`readWakeLock`); `simulateReturnFromBackground` marca el sentinel como liberado por el navegador y dispara `visibilitychange` sintético. Para simular «API no soportada»: `Object.defineProperty(navigator, 'wakeLock', { get: () => undefined, configurable: true })` — `'wakeLock' in navigator` sigue true, pero el narrowing del hook lo trata como no-API.
- **zustand**: selector `state.x[id] ?? []` devuelve referencia nueva por llamada → React #185 (máx. profundidad). El `?? []` SIEMPRE fuera del selector.
- **Orden `children` en Dexie = por UUID**, no creación: scopear tarjetas con `div.shadow-cartoon` + `hasText(nombre)`, nunca `.nth()` entre tarjetas.
- **`getByText` subcadenas**: «1 estrella» casa con «1 de 1 estrellas»; «Racha: 1 día» con «Mejor racha…» → `exact: true`. `getByText('NaN')` casa subcadenas case-insensitive.
- **Stub `speechSynthesis`**: `Object.defineProperty` (accessor); utterance usa `onend` (NUNCA `onended`); `AudioContext` sí por asignación. Jingles deducidos por tamaño de WAV (`JINGLE_BYTES` en `stubs.ts`).
- **Reloj Playwright**: pausado → `setTimeout` de la app no expiran hasta `fastForward`; `fastForward` dispara cada timer a lo sumo UNA vez (mata el bucle 1 Hz → el motor recalcula desde `Date.now()`, correcto).
- Abrir tarde una rutina → vencidas = `missed` con `untracked: true` en expectativas. «Guardado» (`savedAt`) hay que esperarlo antes de recargar.
- `es.taskNames` duplicadas entre rutinas rompen `.filter({ hasText })`: scopear por tarjeta/listitem. Horas del picker = `value` de `<input>`: asertar `toHaveValue`.
- Sin voces es-* en Chromium headless: tarjeta de voz muestra aviso de degradación (esperado).
- `<details>` en Modo Padre: hay varios desde #8/#9 — abrir por su texto (`getByText`), no por `locator('summary')`.
- **Historial git**: si un commit mezcla features de un archivo compartido (p. ej. ParentMode con wiring de dos features), separa con `reset --soft` + ediciones temporales + `--amend` ANTES de push; cada commit debe compilar solo.

## Estructura (referencia rápida, no leer archivos para esto)

- `src/components/`: ChildMode (dashboard niño: pausa/saltar/meta/confeti), ParentMode (+ AddChildForm, GoalEditor, WeeklySummary por niño), ChildPicker, QuickGate (multiplicación), Confetti, RoutineCard (con badge «Desactivada hoy» + toggle), TaskRow, TaskIcon, TimePicker, DayChips, Avatar, PinInput, OnboardingFlow, ParentGate, ModeButton, Logo.
- `src/lib/` (todos puros + tests): engine (ventanas/actives/`purgeCutoffKey`), completion (aceptación/marked/missed), signals, session (reloj efectivo de pausa, ADR-0006), week (semana/racha/meta, ADR-0007), routines, voices, audio (cola FIFO), pin.
- `src/hooks/`: useExecutionEngine (1 Hz recalcula desde `Date.now()`), useSignals (active/loading/paused), useVoices, **useWakeLock** (request con tarea en curso sin pausa; release al perderla/pausar; re-adquisición en `visibilitychange`; fallo silencioso).
- `src/stores/app.ts` (estado + acciones; `toggleRoutineToday`, purga > 180 días en `init`), `src/db/database.ts` (Dexie v1, índice `date` en dayLogs), `src/i18n/es.ts` (TODOS los textos), `src/types.ts`.
- `tests/e2e/`: onboarding(4) template(5) editor(8) time-entry(2) dashboard(4) signals(6) done(5) child-session(4) weekly-goal(3) **device(5)** + `helpers.ts` + `stubs.ts` (audio + wake lock).
- `docs/adr/0001–0007` (0006 pausa=reloj efectivo; 0007 semana/racha derivadas). `docs/PRD.md` intocable.

## Reglas no negociables (resumen)

Sin backend/sync/push; IndexedDB, no `localStorage`; horas = minutos desde medianoche; público 4–8: iconos grandes, voz, sin penalizaciones visuales al niño; solo español, TODO texto en `src/i18n/es.ts`; tokens solo en `src/index.css`; CSP estricta, sin CDN/`eval`/`any` nuevo; Modo Niño sin UI de edición; no tocar `docs/PRD.md`; no cerrar/editar issues ajenas; commits directo a `main` (cada commit compila solo).

## Últimos commits

- `feat: pure purge cutoff helper for log retention` … `test: e2e device reliability specs (wake lock, disable-today, purge)` (#10)
- `feat: screen wake lock during active tasks with fallback notice` · `feat: per-routine disable-today toggle behind parent gate` · `feat: purge day logs older than 180 days at boot`
