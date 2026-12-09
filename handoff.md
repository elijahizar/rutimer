# Handoff — session #13

- **Date**: 2026-12-09 · **Repo**: `/home/elijah/Documents/Projects/rutimer` · **Branch**: `main`, clean, everything pushed.
- **Closed**: #1–#10, #13, #14, **#15 (contraste WCAG + axe)**, **#16 (foco/teclado + ARIA)**, **#17 (TTS Android: caché + cebado; pendiente verificación en tablet)**. **Next**: #11 (real-device HITL, NO code) — PWA + audio already signed off; remaining: wake lock, catch-up, 2 real weeks + KPIs.
- **Standard verification** (if there's code): `npm run build` → `npm run test:unit` (currently 123/123) → `npm run test:e2e` (currently 57/57, includes build) → manual flow on `npm run preview` → commit/push, tick checkboxes + comment ≤ 3 lines.
- ⚠️ `npx playwright test` serves `dist` **without rebuilding**: after editing code, `npm run build` first (or use `npm run test:e2e`). A stale dist produces phantom failures (React #185).

## #11 — real-device HITL (no code, in progress)

Source: issue #11. Deploy already live: **https://elijahizar.github.io/rutimer/** (push to `main` → CI ~45 s).

**Done (2026-12-09)**: items 1 (PWA standalone) and 2 (audio on Android + iPad) signed off by the family. #13, #14, #15 and #16 are deployed; re-test the new dialogs on device.

Still to run on the real tablet + family (PRD §6):

1. ✅ Installable PWA (A2HS) and fully offline: airplane mode → the app loads and keeps data.
2. ✅ Jingles + es-* TTS play on the device (test voice/sfx volume from the Audio card).
3. Wake lock keeps the screen on during an in-progress task; hiding/returning to the tab recovers it. If the browser doesn't support the API, the Audio card shows the fixed instruction.
4. Pause and skip task with multiplication gates and Escape/backdrop behaviour of the new `<dialog>`.
   - **TTS (#17)**: on Android, relaunch the PWA cold, tap once (primes speech), then verify task start, 5-min warning and on-time «¡Hecho!» speak. If a cold launch **without any tap** is still silent, open a follow-up for a «toca para activar la voz» notice (do not hotfix).
5. Profile picker with 2 children (simultaneous routines → switch pill).
6. Session restoration after reloading mid-routine (keeps pause and progress).
7. IndexedDB survives reloads and days (stars, streak, goal).
8. “Desactivar hoy” (disable today) on a real routine (illness/holiday) and verify it doesn't auto-start.

If something fails on the real device: do NOT hotfix — open a new issue with a repro and let a code session handle it.

## Quality pass (2026-12-09, #15/#16)

Audit findings not yet ticketed (only A+B were created): reduced motion ignored (`prefers-reduced-motion`, all animations keep running); two 1 Hz clocks mounted in ChildMode (`useActiveChildIds` + `useExecutionEngine`); `noUncheckedIndexedAccess` yields 78 errors (14 in `src/lib/routines.ts`, 2 in `RoutineCard`, rest tests). Create an issue before touching any of these.

- **#15**: `axe-core` is a devDependency; `tests/e2e/a11y.spec.ts` audits onboarding, parent mode, PIN gate and child dashboard and requires **0 violations**. Text tokens: `*-deep` for text (`mint-deep`, `coral-deep`, `sky-deep`), `grape` darkened to `#643dff`, `text-ink/70` is the minimum for text, active day chips use `bg-mint text-ink`, destructive confirm uses `bg-coral-deep text-white`.
- **#16**: `src/components/Modal.tsx` wraps native `<dialog>` + `showModal()`: manual Tab/Shift+Tab wrap, Escape → `onCancel`, background inert, body scroll lock, focus restored to the opener. Both gates use it. Progressbars expose `aria-valuemin/max/now`.
- **#17**: Android played the jingle but not the TTS. `audio.ts` now warms/caches `es-*` voices (`voiceschanged`) so a transient empty `getVoices()` does not silence cues, and primes `speechSynthesis` with a silent `.` utterance on the first pointer/key gesture (same autoplay policy as `AudioContext`). TTS cases: task start, largest warning only, weekly goal, on-time done, parent «Probar». Task end, smaller warnings, pause/skip/late marks and catch-up of expired warnings are jingle/silent by design.

## Active gotchas (each one cost a debugging round)

- **Night template has a 6th task** “Ir a dormir” 21:00–21:05: real span 19:30–21:05, grace until **21:35**. Full windows: Cenar 19:30–20:00, Bañarse 20:00–20:20, Pijama 20:20–20:25, Dientes 20:30–20:35, Cuento 20:40–20:55, Ir a dormir 21:00–21:05.
- **`page.clock` after `pauseAt`**: `fastForward` advances exactly but leaves the clock **paused**; `Date.now()` inside `page.evaluate` returns ISO in UTC (local TZ = UTC+1 on this host). Read `document.body.innerText`, not the clock.
- **Wake lock stub** (`tests/e2e/stubs.ts`): `installWakeLockStub` defines `navigator.wakeLock` via init script and exposes ONLY counters (`readWakeLock`); `simulateReturnFromBackground` releases the sentinel and fires `visibilitychange`. To simulate “API unsupported”: `Object.defineProperty(navigator, 'wakeLock', { get: () => undefined, configurable: true })`.
- **zustand**: selector `state.x[id] ?? []` returns a new reference on every call → React #185. The `?? []` ALWAYS outside the selector.
- **Dexie `children` order = by UUID**, not creation: scope cards with `div.shadow-cartoon` + `hasText(name)`, never `.nth()`.
- **`getByText` substrings**: “1 estrella” matches “1 de 1 estrellas”; “Racha: 1 día” matches “Mejor racha…” → `exact: true`. `getByText('NaN')` matches case-insensitive substrings.
- **`speechSynthesis` stub**: `Object.defineProperty` (accessor); utterance uses `onend` (NEVER `onended`); `AudioContext` by assignment. Jingles inferred from WAV size (`JINGLE_BYTES` in `stubs.ts`).
- **Playwright clock**: paused → the app's `setTimeout`s don't expire until `fastForward`; `fastForward` fires each timer at most ONCE → the engine recomputes from `Date.now()` (correct).
- Opening a routine late → expired ones are `missed` with `untracked: true` in expectations. “Saved” (`savedAt`) must be awaited before reloading.
- `es.taskNames` duplicated across routines break `.filter({ hasText })`: scope by card/listitem. Picker times = `<input>` `value`: assert `toHaveValue`.
- No es-* voices in headless Chromium: voice card shows the degradation notice (expected). Audio cards: install the audio stub before entering Child Mode.
- `<details>` in Parent Mode: open them by their text (`getByText`), not `locator('summary')`.
- **git history**: if a commit mixes features from a shared file, split it BEFORE pushing; each commit must compile on its own.
- **TimePicker input**: needs an explicit width (`w-16`/`w-20`); default intrinsic width overflows rows. Grid/flex rows need `min-w-0`.
- **e2e default viewport is desktop (1280)**: responsive bugs are invisible unless the spec sets 360 px (real device width). Don't rely on /60+/55 ink text — it fails contrast now.
- **Grid min-width**: plain `grid` uses an `auto` track whose min = item max-content → overflow at 360 px. Use `grid-cols-1` (`minmax(0,1fr)`) + `min-w-0`. Parent Mode mobile spacing: section `p-4 sm:p-8`, cards `p-3 sm:p-5`; don't re-add padding without the 360 px specs.
- **axe + CSP**: `page.addScriptTag` is blocked by the strict CSP. Inject `node_modules/axe-core/axe.min.js` with `page.addInitScript({ path })` in `beforeEach`; with `page.clock` paused call `page.clock.resume()` or axe's `setTimeout` never fires.
- **axe false positives during animations**: `animate-enter`/`animate-pop` start at `opacity: 0`, so contrast reads composited light colors. `settleAnimations()` awaits finite `document.getAnimations()` before running axe; infinite `float` is excluded via `endTime !== Infinity`.
- **Native `<dialog>` has implicit `role=dialog`**: CSS `[role="dialog"]` does NOT match it. Use `dialog` or `getByRole('dialog')` in tests. `showModal()` gives inert background but Tab can reach browser chrome; `Modal` wraps Tab manually. Body scroll and opener focus are handled in its effect cleanup.
- **Contrast tokens**: base `mint`/`coral`/`sky` are fills only, never text (1.6–2.8:1). `grape` `#643dff` passes on white/cream and `/10` tints (hover tints use `text-grape-deep`); `text-ink/70` is the lightest passing ink. Re-run `a11y.spec.ts` after any color change.
- **TTS primer vs stubs**: the first real gesture speaks a `.` at volume 0. `installAudioStub` **ignores volume 0**, so `readSignals` keeps containing only audible cues; `voice.spec.ts` has its own voice stub that records the primer. If you add another silent cue, it won't show in `readSignals` either — that's intentional.
- **Android voices**: never call `getVoices()` directly for cue playback; use `readSpanishVoices()` (cache + `voiceschanged`). An empty `getVoices()` must not mean «no voice» while the cache has one.

## Structure (quick reference, don't read files for this)

- `src/components/`: ChildMode (child dashboard: pause/skip/goal/confetti), ParentMode (+ AddChildForm, GoalEditor, WeeklySummary per child), ChildPicker, **Modal** (native dialog: trap/Escape/inert/scroll/focus), QuickGate, ParentGate (both use Modal), Confetti, RoutineCard (disabled-today badge + toggle), TaskRow, TaskIcon, TimePicker, DayChips, Avatar, PinInput, OnboardingFlow, ModeButton, Logo.
- `src/lib/` (all pure + tests): engine (windows/actives/`purgeCutoffKey`), completion (acceptance/marked/missed), signals, session (pause effective clock, ADR-0006), week (week/streak/goal, ADR-0007), routines, voices, audio (FIFO queue), pin.
- `src/hooks/`: useExecutionEngine (1 Hz recompute from `Date.now()`), useSignals (active/loading/paused), useVoices, useWakeLock.
- `src/stores/app.ts` (state + actions; `toggleRoutineToday`, purge > 180 days in `init`), `src/db/database.ts` (Dexie v1, `date` index), `src/i18n/es.ts` (ALL copy), `src/types.ts`.
- `tests/e2e/`: onboarding(4) template(5) editor(9) time-entry(2) dashboard(4) signals(7) done(5) child-session(4) weekly-goal(3) device(5) **a11y(4)** **dialog(3)** **voice(2)** + `helpers.ts` + `stubs.ts`.
- `docs/adr/0001–0007` (0005 audio queue + voice warmup; 0006 pause = effective clock; 0007 derived week/streak). `docs/PRD.md` untouchable.

## Non-negotiable rules (summary)

No backend/sync/push; IndexedDB, not `localStorage`; times = minutes since midnight; audience 4–8: big icons, voice, no negative visual penalties for the child; Spanish only, ALL copy in `src/i18n/es.ts`; tokens only in `src/index.css`; strict CSP, no CDN/`eval`/new `any`; Child Mode with no editing UI; don't touch `docs/PRD.md`; don't close/edit issues that aren't yours; commit directly to `main` (each commit compiles on its own).

## Latest commits

- `fix: warm and unlock TTS for Android cold starts` (#17) — cached `es-*` voices + silent primer on first gesture; `voice.spec.ts`; stub ignores volume-0 cues.
- `fix: trap focus and expose progress values in dialogs` (#16) — native `Modal`, Tab wrap, Escape, inert + scroll lock + focus restore; progressbar ARIA values.
- `fix: meet WCAG AA contrast and add axe e2e audit` (#15) — `*-deep` text tokens, ink/70, `a11y.spec.ts` with axe injected via init script.
- `docs: handoff for #14 mobile editor fixes` · `fix: enlarge mobile editor fields and contain audio settings` (#14)
- `fix: keep parent task rows within narrow viewports` (#13)
- `feat: pure purge cutoff helper for log retention` … `test: e2e device reliability specs` (#10)
