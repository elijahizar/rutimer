# Handoff — sesión #10

- **Fecha**: 2026-12-09 · **Repo**: `/home/elijah/Documents/Projects/rutimer` · **Branch**: `main`, limpio, todo empujado.
- **Cerradas**: #1–#9. **Siguiente**: #10 (Wake Lock + «Desactivar hoy» + purga). Luego #11 (HITL, sin código).
- **Verificación estándar** (toda issue): `npm run build` → `npm run test:unit` (hoy 120/120) → `npm run test:e2e` (hoy 41/41, incluye build) → flujo manual en `npm run preview` → commitear/empujar, marcar checkboxes + comentario ≤ 3 líneas.
- ⚠️ `npx playwright test` sirve el `dist` **sin rebuild**: tras editar código, `npm run build` primero (o usa `npm run test:e2e`). Un dist obsoleto produce fallos fantasma (React #185).

## Reglas anti-token (obedecer, no re-explorar)

- No leer `docs/PRD.md` completo: solo las líneas citadas abajo.
- No leer archivos enteros salvo el mapa lo diga: `grep` + `read` con offset.
- Los specs existentes: importar patrones de `tests/e2e/stubs.ts` / `helpers.ts`; no reescribir stubs.
- Skills: `session-boot` carga este handoff al inicio de cada sesión (definido en `AGENTS.md` + `.opencode/skills/session-boot/`); `karpathy-guidelines` antes de tocar código; `caveman` si el contexto lo permite.
- Commits pequeños, convencionales, inglés, rutas explícitas (nunca `-A`: el harness reescribe `.opencode/opencode.json`).
- Port 4173 ocupado: `lsof -ti :4173 | xargs -r kill`.

## #10 — diseño ya decidido (no re-explorar el dominio)

Fuente: issue #10 + PRD L73–79 («Desactivar hoy»), L100 (wake lock), L126 (purga ≥ 90 / > 180 días).

1. **«Desactivar hoy»** por rutina (tras gate: vive en Modo Padre, el PIN ya es el gate):
   - `Routine.disabledDates` **ya existe** en `types.ts` y `isAssigned()` **ya lo comprueba** (`src/lib/engine.ts` ~L70) → desactivada hoy no auto-arranca gratis.
   - Store: `toggleRoutineToday(routineId)` — push/pop de `dateKey(Date.now(), 0)` en `disabledDates`, copiando el patrón de `setRoutineDays` (`stores/app.ts` ~L291: optimista + `put` + `savedAt`).
   - UI: botón en `RoutineCard` (activable/desactivable el mismo día, etiqueta con estado). i18n nuevo.
   - Racha: días sin log no rompen (#9 ya lo cubre) ✓. No requiere ADR.
2. **Wake Lock** — hook nuevo `src/hooks/useWakeLock.ts`:
   - Request `'screen'` mientras `currentTask !== null && !engine.paused`; release al perder tarea/rutina o al pausar; re-adquisición en `visibilitychange` (state `visible`); fallo silencioso (nunca rompe el motor).
   - API no soportada (`!('wakeLock' in navigator)`) → instrucción fija en la tarjeta Audio del padre (i18n), solo renderizada entonces.
   - E2E: stub `navigator.wakeLock` con init script (grabar request/release en `window.__wakelock`); assertions de llamadas, no de locks reales.
3. **Purga** de `DayLog` > 180 días en `init()` (`stores/app.ts` ~L111):
   - `db.dayLogs.where('date').below(cutoff).delete()` — el índice `date` ya existe (`db/database.ts` L27, sin bump de versión).
   - cutoff = `dateKey` de hoy − 180 días, con aritmética de `Date` (`setDate`), nunca restando ms (DST).
   - E2E: seed de un log viejo con `page.evaluate` (put directo en IndexedDB, fecha «2026-06-01») → reload → desaparece; logs de hoy intactos.

### Tests #10

- Unit: helper puro del cutoff (p. ej. `purgeCutoffKey(now)` en `lib/week.ts` o `lib/engine.ts`) + casos límite.
- E2E: desactivar hoy (toggle en padre → modo niño dentro de gracia muestra idle), wake lock (stub + request/release en transición de tarea), purga (seed + reload). Ventanas reales: mañana L–V 07:00–08:05 (8 tareas), noche todos los días 19:30–21:05 (Cenar 19:30–20:00, Bañarse 20:00–20:20, Pijama 20:20–20:25, Dientes 20:30–20:35, Cuento 20:40–20:55).
- Patrón de apertura: `page.clock.install({ time: T−60_000 })` → `completeOnboarding` (deja en Modo Padre) → plantilla → `saved` visible → `page.clock.pauseAt(T)` → botón Modo Niño.

## Mapa de archivos para #10 (qué leer, nada más)

| Archivo | Qué sacar |
|---|---|
| `src/stores/app.ts` | `init` (~L111) y patrón de acciones (`setRoutineDays` ~L291). |
| `src/components/RoutineCard.tsx` | Dónde encaja el botón (render ~L143+). Leer ento si acaso: ~230 líneas. |
| `src/hooks/useExecutionEngine.ts` | 96 líneas: `EngineSnapshot` (campos `currentTask`, `paused`, `now`). |
| `src/lib/engine.ts` | Solo `dateKey` (L63) e `isAssigned` (L70): `grep` + `read` offset. |
| `src/components/ParentMode.tsx` | Solo la tarjeta Audio (~L363): añadir aviso wake lock. |
| `tests/e2e/{helpers,stubs}.ts` | `completeOnboarding`, `readIndexedDB`, `installAudioStub` si asiertas señales. |

## #11 — HITL dispositivos reales (sin código)

Preparar checklist demoable en tablet real + familia: PWA instalable y offline total, jingles + TTS es-*, wake lock mantiene pantalla, pausa/saltar con gates de multiplicación, selector de perfiles con 2 niños, restauración de sesión tras recargar, IndexedDB sobrevive. Deploy ya activo: https://elijahizar.github.io/rutimer/ (push a `main` → CI ~45 s).

## Gotchas vigentes (cada uno costó una depuración)

- **zustand**: selector `state.x[id] ?? []` devuelve referencia nueva por llamada → React #185 (máx. profundidad). El `?? []` SIEMPRE fuera del selector.
- **Orden `children` en Dexie = por UUID**, no creación: scopear tarjetas con `div.shadow-cartoon` + `hasText(nombre)`, nunca `.nth()` entre tarjetas.
- **`getByText` subcadenas**: «1 estrella» casa con «1 de 1 estrellas»; «Racha: 1 día» con «Mejor racha…» → `exact: true`. `getByText('NaN')` casa subcadenas case-insensitive.
- **Stub `speechSynthesis`**: `Object.defineProperty` (accessor); utterance usa `onend` (NUNCA `onended`); `AudioContext` sí por asignación. Jingles deducidos por tamaño de WAV (`JINGLE_BYTES` en `stubs.ts`).
- **Reloj Playwright**: pausado → `setTimeout` de la app no expiran hasta `fastForward`; `fastForward` dispara cada timer a lo sumo UNA vez (mata el bucle 1 Hz → el motor recalcula desde `Date.now()`, correcto).
- Abrir tarde una rutina → vencidas = `missed` con `untracked: true` en expectativas. «Guardado» (`savedAt`) hay que esperarlo antes de recargar.
- `es.taskNames` duplicadas entre rutinas rompen `.filter({ hasText })`: scopear por tarjeta/listitem. Horas del picker = `value` de `<input>`: asertar `toHaveValue`.
- Sin voces es-* en Chromium headless: tarjeta de voz muestra aviso de degradación (esperado).
- `<details>` en Modo Padre: hay varios desde #8/#9 — abrir por su texto (`getByText`), no por `locator('summary')`.

## Estructura (referencia rápida, no leer archivos para esto)

- `src/components/`: ChildMode (dashboard niño: pausa/saltar/meta/confeti), ParentMode (+ AddChildForm, GoalEditor, WeeklySummary por niño), ChildPicker, QuickGate (multiplicación), Confetti, RoutineCard, TaskRow, TaskIcon, TimePicker, DayChips, Avatar, PinInput, OnboardingFlow, ParentGate, ModeButton, Logo.
- `src/lib/` (todos puros + tests): engine (ventanas/actives), completion (aceptación/marked/missed), signals, session (reloj efectivo de pausa, ADR-0006), week (semana/racha/meta, ADR-0007), routines, voices, audio (cola FIFO), pin.
- `src/stores/app.ts` (estado + acciones), `src/db/database.ts` (Dexie v1), `src/hooks/` (useExecutionEngine, useSignals con modos active/loading/paused, useVoices), `src/i18n/es.ts` (TODOS los textos), `src/types.ts`.
- `tests/e2e/`: onboarding(4) template(5) editor(8) time-entry(2) dashboard(4) signals(6) done(5) child-session(4) weekly-goal(3) + `helpers.ts` + `stubs.ts` (stub de audio compartido).
- `docs/adr/0001–0007` (0006 pausa=reloj efectivo; 0007 semana/racha derivadas). `docs/PRD.md` intocable.

## Reglas no negociables (resumen)

Sin backend/sync/push; IndexedDB, no `localStorage`; horas = minutos desde medianoche; público 4–8: iconos grandes, voz, sin penalizaciones visuales al niño; solo español, TODO texto en `src/i18n/es.ts`; tokens solo en `src/index.css`; CSP estricta, sin CDN/`eval`/`any` nuevo; Modo Niño sin UI de edición; no tocar `docs/PRD.md`; no cerrar/editar issues ajenas; commits directo a `main`.

## Últimos commits

- `feat: pure weekly aggregation with streak rules` … `docs: adr-0007 derived weekly star aggregation` (#9)
- `chore: shared e2e audio stub for signal specs` (−411 líneas de duplicación en specs)
