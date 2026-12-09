# Handoff — session #12

- **Date**: 2026-12-09 · **Repo**: `/home/elijah/Documents/Projects/rutimer` · **Branch**: `main`, clean, everything pushed.
- **Closed**: #1–#10, #13, #14. **Next**: #11 (real-device HITL, NO code) — PWA + audio already signed off; remaining: wake lock, catch-up, 2 real weeks + KPIs.
- **Standard verification** (if there's code): `npm run build` → `npm run test:unit` (currently 123/123) → `npm run test:e2e` (currently 48/48, includes build) → manual flow on `npm run preview` → commit/push, tick checkboxes + comment ≤ 3 lines.
- ⚠️ `npx playwright test` serves `dist` **without rebuilding**: after editing code, `npm run build` first (or use `npm run test:e2e`). A stale dist produces phantom failures (React #185).

## #11 — real-device HITL (no code, in progress)

Source: issue #11. Deploy already live: **https://elijahizar.github.io/rutimer/** (push to `main` → CI ~45 s).

**Done (2026-12-09)**: items 1 (PWA standalone) and 2 (audio on Android + iPad) signed off by the family. #13 (task rows overflowing on narrow screens) fixed in `0884a90`; #14 (audio card overflow + cramped editor at 360 px) fixed in `961da15`; re-test on device.

Still to run on the real tablet + family (PRD §6):

1. ✅ Installable PWA (A2HS) and fully offline: airplane mode → the app loads and keeps data.
2. ✅ Jingles + es-* TTS play on the device (test voice/sfx volume from the Audio card).
3. Wake lock keeps the screen on during an in-progress task; hiding/returning to the tab recovers it. If the browser doesn't support the API, the Audio card shows the fixed instruction.
4. Pause and skip task with multiplication gates (Child Mode → parent buttons).
5. Profile picker with 2 children (simultaneous routines → switch pill).
6. Session restoration after reloading mid-routine (keeps pause and progress).
7. IndexedDB survives reloads and days (stars, streak, goal).
8. “Desactivar hoy” (disable today) on a real routine (illness/holiday) and verify it doesn't auto-start.

If something fails on the real device: do NOT hotfix — open a new issue with a repro and let a code session handle it.

## Active gotchas (each one cost a debugging round)

- **Night template has a 6th task** “Ir a dormir” (go to bed) 21:00–21:05: real span 19:30–21:05, grace until **21:35** (the 5-task list in handoff v10 was incomplete → phantom failure in the wake lock e2e). Full windows: Cenar (dinner) 19:30–20:00, Bañarse (bath) 20:00–20:20, Pijama (pyjamas) 20:20–20:25, Dientes (teeth) 20:30–20:35, Cuento (story) 20:40–20:55, Ir a dormir 21:00–21:05.
- **`page.clock` after `pauseAt`**: `fastForward` advances exactly but leaves the clock **paused** (it doesn't run in real time); `Date.now()` inside `page.evaluate` returns ISO in **UTC** (local TZ = UTC+1 on this host). To diagnose the view, read `document.body.innerText`, not the clock.
- **Wake lock stub** (`tests/e2e/stubs.ts`): `installWakeLockStub` defines `navigator.wakeLock` via init script and exposes ONLY counters (`readWakeLock`); `simulateReturnFromBackground` marks the sentinel as released by the browser and fires a synthetic `visibilitychange`. To simulate “API unsupported”: `Object.defineProperty(navigator, 'wakeLock', { get: () => undefined, configurable: true })` — `'wakeLock' in navigator` stays true, but the hook's narrowing treats it as non-API.
- **zustand**: selector `state.x[id] ?? []` returns a new reference on every call → React #185 (max depth). The `?? []` ALWAYS outside the selector.
- **Dexie `children` order = by UUID**, not creation: scope cards with `div.shadow-cartoon` + `hasText(name)`, never `.nth()` between cards.
- **`getByText` substrings**: “1 estrella” matches “1 de 1 estrellas”; “Racha: 1 día” matches “Mejor racha…” → `exact: true`. `getByText('NaN')` matches case-insensitive substrings.
- **`speechSynthesis` stub**: `Object.defineProperty` (accessor); utterance uses `onend` (NEVER `onended`); `AudioContext` by assignment. Jingles inferred from WAV size (`JINGLE_BYTES` in `stubs.ts`).
- **Playwright clock**: paused → the app's `setTimeout`s don't expire until `fastForward`; `fastForward` fires each timer at most ONCE (kills the 1 Hz loop → the engine recomputes from `Date.now()`, correct).
- Opening a routine late → expired ones are `missed` with `untracked: true` in expectations. “Saved” (`savedAt`) must be awaited before reloading.
- `es.taskNames` duplicated across routines break `.filter({ hasText })`: scope by card/listitem. Picker times = `<input>` `value`: assert `toHaveValue`.
- No es-* voices in headless Chromium: voice card shows the degradation notice (expected).
- `<details>` in Parent Mode: several since #8/#9 — open them by their text (`getByText`), not `locator('summary')`.
- **git history**: if a commit mixes features from a shared file (e.g. ParentMode with wiring for two features), split it with `reset --soft` + temporary edits + `--amend` BEFORE pushing; each commit must compile on its own.
- **TimePicker input**: `<input>` default intrinsic width is ~297 px. It must have an explicit width (`w-16`); otherwise every flex row overflows (this was #13: parent task rows off-screen below ~768 px). Grid/flex rows also need `min-w-0` on the item, or `min-width:auto` pins them to min-content and overflows the track.
- **e2e default viewport is desktop (1280)**: responsive bugs are invisible unless the spec sets a mobile viewport (see `en móvil...` in `routine-editor.spec.ts` / `signals.spec.ts`). Real device is **360 px** wide (not 375 from the earlier issue text).
- **Grid min-width**: a plain `grid` uses an `auto` track whose min = item max-content → the audio card (voice `<select>` + Probar, ~306 px) overflowed 360 px phones (#14). Use `grid-cols-1` (`minmax(0,1fr)`) + `min-w-0` on flex children. Long labels/inputs: explicit widths — never rely on intrinsic input widths.
- **Parent Mode mobile spacing**: section `p-4 sm:p-8`, cream cards `p-3 sm:p-5`, profile card `p-3 sm:p-4`, routine card `p-3 sm:p-4`. Deep nesting left only ~164 px for task rows at 360 px before this; don't re-add padding without running the 360 px specs.

## Structure (quick reference, don't read files for this)

- `src/components/`: ChildMode (child dashboard: pause/skip/goal/confetti), ParentMode (+ AddChildForm, GoalEditor, WeeklySummary per child), ChildPicker, QuickGate (multiplication), Confetti, RoutineCard (with “Disabled today” badge + toggle), TaskRow, TaskIcon, TimePicker, DayChips, Avatar, PinInput, OnboardingFlow, ParentGate, ModeButton, Logo.
- `src/lib/` (all pure + tests): engine (windows/actives/`purgeCutoffKey`), completion (acceptance/marked/missed), signals, session (pause effective clock, ADR-0006), week (week/streak/goal, ADR-0007), routines, voices, audio (FIFO queue), pin.
- `src/hooks/`: useExecutionEngine (1 Hz recompute from `Date.now()`), useSignals (active/loading/paused), useVoices, **useWakeLock** (request with an in-progress task and no pause; release when losing it/pausing; re-acquire on `visibilitychange`; silent failure).
- `src/stores/app.ts` (state + actions; `toggleRoutineToday`, purge > 180 days in `init`), `src/db/database.ts` (Dexie v1, `date` index on dayLogs), `src/i18n/es.ts` (ALL copy), `src/types.ts`.
- `tests/e2e/`: onboarding(4) template(5) editor(9, incl. 360px row regression) time-entry(2) dashboard(4) signals(7, incl. 360px audio regression) done(5) child-session(4) weekly-goal(3) **device(5)** + `helpers.ts` + `stubs.ts` (audio + wake lock).
- `docs/adr/0001–0007` (0006 pause = effective clock; 0007 derived week/streak). `docs/PRD.md` untouchable.

## Non-negotiable rules (summary)

No backend/sync/push; IndexedDB, not `localStorage`; times = minutes since midnight; audience 4–8: big icons, voice, no negative visual penalties for the child; Spanish only, ALL copy in `src/i18n/es.ts`; tokens only in `src/index.css`; strict CSP, no CDN/`eval`/new `any`; Child Mode with no editing UI; don't touch `docs/PRD.md`; don't close/edit issues that aren't yours; commit directly to `main` (each commit compiles on its own).

## Latest commits

- `fix: enlarge mobile editor fields and contain audio settings` (#14) — `grid-cols-1`, stacked warning rows, less nested padding on mobile, 80px/20px time input, wrapping task names.
- `fix: keep parent task rows within narrow viewports` (#13) — TimePicker explicit width + wrapping row + mobile regression spec.
- `feat: pure purge cutoff helper for log retention` … `test: e2e device reliability specs (wake lock, disable-today, purge)` (#10)
- `feat: screen wake lock during active tasks with fallback notice` · `feat: per-routine disable-today toggle behind parent gate` · `feat: purge day logs older than 180 days at boot`
