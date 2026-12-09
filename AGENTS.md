# AGENTS.md — instructions for development agents

## What Rutimer is

Local-first daily-routine PWA for children aged 4–8. The parent configures routines with **fixed times per task**; the child follows them on a shared household tablet/phone through an **active dashboard**: current task, countdown, big icons, jingles and voice (TTS). The child taps “¡Hecho!” and earns stars; the parent reviews the weekly log.

**Source of truth**: `docs/PRD.md` (read it in full before touching code), the GitHub issues (`elijahizar/rutimer`) and the ADRs in `docs/adr/` (architectural decisions already made: do not contradict them without a new ADR).

## Mandatory skills

- **`session-boot`** — load it at the START of every working session in this repo, before any tool call: bootstrap from `handoff.md` (state + design + gotchas) without the user asking. When an issue is closed, refresh `handoff.md` for the next session.
- **`karpathy-guidelines`** — load it in every session before touching code and keep it active. If the ID is unavailable, apply the rules in `.opencode/skills/karpathy-guidelines/SKILL.md`.
- **`caveman`** — use it when the user asks for it or when the context allows.

## NON-NEGOTIABLE product decisions

These decisions are closed by design. Do not change them or “improve” them without being explicitly asked:

- **No backend, no accounts, no sync** — everything lives in the device's IndexedDB.
- **No push notifications** — the model is an active dashboard; signals ring while the app is open.
- **Fixed times per task** anchored to the clock — no chained durations.
- **Audience 4–8 years**: big icons and voice are a requirement, not decoration. No negative visual penalties for the child on the dashboard.
- **Spanish only**, but all copy lives in `src/i18n/es.ts` (i18n-ready, no stray strings in components).
- **Lively cartoon aesthetic** (Duolingo/Khan Academy Kids style): Tailwind tokens defined once.
- **Child Mode separate from Parent Mode**, with parental gates. The child dashboard does not expose editing UI.

## Fixed stack

Vite + React + TypeScript + Tailwind · Zustand (state) · Dexie (IndexedDB) · vite-plugin-pwa (manifest + SW precache) · Web Speech API (TTS) · Web Audio (CC0 jingles in `/public/audio`) · Screen Wake Lock API.

## Domain model (conventions)

- Task times: **minutes since midnight** (integers). Render local `HH:MM`.
- Data structure and log semantics (`on_time|late|missed|skipped`, `untracked`, streak ≥ 80 %): follow the PRD section 4 schema, without renaming entities.
- Immediate persistence (≤ 500 ms after each edit; no global “save” button).
- Routine grace window: 30 min before the first task until 30 min after the last.

## Per-issue workflow

1. `gh issue view <N> --repo elijahizar/rutimer` — the issue is YOUR specification. Meet **all** its acceptance criteria.
2. Implement **only** the issue scope. Do not pull forward features from later issues or invent business logic that wasn't asked for. Placeholders must be honest, not façades.
3. Verify on the production build (`npm run build && npm run preview`), not just in dev.
4. When done: commit and push to `main`, tick the issue checkboxes and comment a summary of what was done + how to test it in ≤ 3 lines.
5. If the work introduces or changes an architectural decision, write a new ADR in `docs/adr/` (or update the existing one's status if it's a clarification). Follow `docs/adr/README.md`.
6. If a criterion turns out impossible or ambiguous, **stop and ask** instead of deviating.

## Code conventions

- Small, conventional commits, in English, directly on `main`.
- Small, typed components; no `eval`; strict CSP.
- Typing (Pocock): no new `any` — at boundaries (`page.evaluate`, IndexedDB) use `unknown` + narrowing; literal maps with `satisfies`; new states as discriminated unions; exhaustive switches with a `never` check; `src/lib` exports with an explicit return type.
- Pure domain logic in `src/lib` with vitest tests; components render, they don't compute.
- No runtime CDNs: everything self-hosted/bundled (the app works 100 % offline).
- Do not modify `docs/PRD.md` and do not close/edit issues that are not yours.

## Definition of done (all issues)

- [ ] All issue checkboxes met and verified on the production build.
- [ ] Page reload keeps the data (real IndexedDB, not localStorage).
- [ ] No stray copy outside `src/i18n/es.ts`.
- [ ] Demoable autonomously (the issue says what must be visible in < 2 min).
