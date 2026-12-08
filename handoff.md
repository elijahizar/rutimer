# Handoff — siguiente sesión

- **Fecha**: 2026-12-08
- **Repo**: `/home/elijah/Documents/Projects/rutimer`
- **Branch**: `main`
- **Estado**: limpio, todo empujado.
- **Issues cerrados**: #1, #2, #3.
- **Issue siguiente**: #4 — «Editor de rutinas completo + plantilla "Rutina de noche"» (ya desbloqueada).

## Skills obligatorios

- **`karpathy-guidelines`**: cargar al iniciar sesión (el ID funciona; si falla, leer `.opencode/skills/karpathy-guidelines/SKILL.md` y aplicar sus 4 reglas: pensar antes, simplicidad, cambios quirúrgicos, verificación).
- **`caveman`**: activar cuando el usuario lo pida o cuando el contexto lo permita.

## Skills propuestas para la sesión de #4

- **`grill-with-docs`** (recomendada al empezar): #4 tiene decisiones abiertas (drag nativo vs librería, semántica exacta de «solapamiento», horas de la plantilla nocturna, mantener solo-E2E o añadir vitest). Un grill corto las cierra contra el PRD/ADRs y deja el resultado documentado. **Ya instalada en el repo**: `.agents/skills/grill-with-docs` (fuente `mattpocock/skills`, lock en `skills-lock.json`). Es un wrapper: si el ID no carga, invocar directamente sus dos componentes (`grilling` + `domain-modeling`, ambos instalados junto a ella).
- **`tdd`** (opcional): la detección de solapamientos es función pura y se presta a red-green-refactor; pero hoy el repo solo tiene E2E — decidirlo con el usuario antes de introducir vitest.
- **`diagnose`**: si aparece un bug o regresión (p. ej. persistencia o render), seguir su loop reproducir → minimizar → hipótesis → instrumentar → arreglar → test de regresión.
- **`find-skills`**: si falta alguna habilidad concreta (a11y, drag&drop, etc.), buscar e instalar antes de improvisar.

## Qué hay hecho

1. **PWA shell** (#1) — Vite + React + TS + Tailwind, vite-plugin-pwa (manifest + SW precache, offline total), tokens cartoon en `src/index.css`, textos en `src/i18n/es.ts`, Zustand + Dexie. ADR-0001.

2. **Onboarding + parental gate** (#2) — PIN 4 dígitos doble confirmación, SHA-256 + `pinSalt` con `crypto.subtle`, primer perfil de niño con 12 avatares SVG, onboarding solo si no hay configuración completa, app arranca en Modo Niño, Modo Padre pide PIN (desbloqueo de sesión, no persistente). ADR-0002.

3. **Plantilla «Mañana colegio» + biblioteca** (#3) — commits `03c8871` + `a72cc26` + `f0dbb51`:
   - `src/data/tasks.ts`: 28 tareas (`id`, `iconId`, `suggestedMinutes`); nombres en `es.taskNames` (patrón avatares: datos ≠ textos).
   - `src/data/templates.ts`: plantilla 07:00–08:00, días `[1,2,3,4,5]`, `TaskLibraryId`/`TemplateId` tipados.
   - `TaskIcon` (28 SVG lineales 24×24, `currentColor`, claves por `iconId`, con fallback), `TimePicker` (−5/+5, wrap 0–1439, `formatMinutes` exportado), `DayChips` (orden L M X J V S D, `aria-pressed`), `RoutineCard`.
   - Store: `routines` en estado, `init()` carga `db.routines`, `applyTemplate` (snapshot de nombre+icono, guard de duplicados por `Routine.templateId`), `setRoutineDays`, `setTaskStart` (optimista + `db.routines.put` inmediato).
   - `ParentMode`: sección Rutinas agrupada por niño, CTA de plantilla si no hay rutina, biblioteca colapsable (`details`); indicador «Guardado» (`savedAt`) movido a nivel general.
   - Tests: `tests/e2e/helpers.ts` (`completeOnboarding`, `unlockParentMode`, `readIndexedDB` con `routines`) + `routine-template.spec.ts` (5 tests). Suite completa 9/9.
   - ADR-0003 (snapshot de biblioteca + `templateId`).

## Estructura actual

```
src/
├── App.tsx                 # Shell + boot + navegación
├── components/
│   ├── Avatar.tsx
│   ├── DayChips.tsx        # L M X J V S D, aria-pressed
│   ├── Logo.tsx
│   ├── ModeButton.tsx
│   ├── OnboardingFlow.tsx
│   ├── ParentGate.tsx
│   ├── ParentMode.tsx      # Rutinas por niño + CTA + biblioteca + audio
│   ├── ChildMode.tsx
│   ├── PinInput.tsx
│   ├── RoutineCard.tsx     # chips + tareas con TimePicker
│   ├── TaskIcon.tsx        # 28 iconos SVG por iconId
│   └── TimePicker.tsx      # −5/+5, wrap 0–1439, formatMinutes
├── data/
│   ├── avatars.ts
│   ├── tasks.ts            # 28 tareas de biblioteca
│   └── templates.ts        # «Mañana colegio»
├── db/database.ts          # Dexie: children/routines/dayLogs/settings
├── lib/pin.ts              # SHA-256 + salt
├── stores/app.ts           # settings, children, routines, mode, parentUnlocked
├── i18n/es.ts              # TODOS los textos (es.taskNames, es.templateNames…)
├── types.ts                # + Routine.templateId?
└── index.css               # tokens tema
tests/e2e/
├── helpers.ts              # completeOnboarding, unlockParentMode, readIndexedDB
├── onboarding.spec.ts      # 4 tests
└── routine-template.spec.ts # 5 tests
docs/adr/000{1,2,3}-*.md    # + README índice actualizado
```

## Reglas no negociables

- Sin backend, sin cuentas, sin sync.
- Sin notificaciones push.
- Horas fijas por tarea (minutos desde medianoche, enteros).
- Público 4–8 años: iconos grandes, voz, sin penalizaciones visuales.
- Solo español, todo texto en `src/i18n/es.ts`.
- Estética cartoon viva, tokens solo en `src/index.css`.
- Modo Niño separado del Modo Padre, con parental gates.
- IndexedDB, no `localStorage`.
- CSP estricta, sin CDN, sin `eval`.
- Commits pequeños, convencionales, en inglés, directo a `main`.
- No modificar `docs/PRD.md`; no cerrar/editar issues que no sean la tuya.

## Siguiente tarea: issue #4

**Fuente**: `gh issue view 4 --repo elijahizar/rutimer`.

Editor completo de rutinas en Modo Padre (tras gate) + plantilla «Rutina de noche»:

- CRUD de tareas dentro de una rutina, con reordenado por arrastre.
- Tarea personalizada: nombre libre + icono de biblioteca + hora.
- Solapamiento de tareas dentro de una rutina: **aviso visible, no bloqueo**.
- Solapamiento entre rutinas del mismo niño: **aviso de conflicto en el listado**.
- Plantilla «Rutina de noche» disponible y aplicable.
- Persistencia inmediata ≤ 500 ms, estado consistente tras recarga.

### Decisiones abiertas (grillar antes de implementar)

1. **Drag**: HTML5 drag&drop nativo vs pointer events propios. En tablet pesa; el nativo es malo en táctil. Decidir con el usuario.
2. **Semántica de solapamiento**: ¿aviso por par adyacente o contra todas las tareas de la rutina? ¿se recalcula en cada edición?
3. **Conflicto entre rutinas**: ¿ventana de gracia (30 min antes/última tarea, PRD) o cruce directo de rangos por día?
4. **Plantilla nocturna**: horas exactas (proponer: 19:30 cenar → 20:00 baño → 20:15 pijama → 20:30 dientes → 20:40 cuento → 21:00 dormir) y días (¿toda la semana?).
5. **¿Borrar rutinas/tareas en #4?**: el AC dice CRUD de tareas; decidir si «eliminar rutina» entra aquí o más tarde.
6. **Tests unitarios**: mantener solo-E2E (actual) o añadir vitest para las funciones puras de solapamiento.

### Notas técnicas para #4

- Los avisos son feedback visual al padre; **nada de penalizaciones al niño**.
- Tareas nuevas → `iconId` debe existir en `TaskIcon` (record por `iconId` + fallback); si se añaden iconos, mantener `Record<..., string>` total de `es.taskNames` (`satisfies` lo exige en compilación).
- `applyTemplate` ya evita duplicados por `templateId` + `childId`; la 2ª plantilla reusa ese camino (nuevo CTA o selector).
- Snapshot: renombrar/editar biblioteca no reescribe rutinas guardadas (ADR-0003). Para renombrar tareas de una rutina existente, el editor escribe sobre `RoutineTask` directamente.
- `RoutineCard`/`DayChips`/`TimePicker` son presentacionales con handlers inyectados: reusar y no acoplar al store si no hace falta.
- `savedAt` dispara «Guardado en el dispositivo» (nivel general en `ParentMode`): esperarlo en E2E antes de recargar (la recarga inmediata puede ganarle al `put` de Dexie).

## Verificación estándar (toda issue)

1. `npm run build`
2. `npm run test:e2e` (hoy 9/9)
3. Flujo manual en `npm run preview`
4. `git status` limpio al final; commitear/empujar; marcar checkboxes + comentario ≤ 3 líneas en la issue.

## Riesgos y notas

- `loadSettings()` no crea fila por defecto: se escribe solo al terminar onboarding.
- `Settings.pinSalt` campo de #2, sin migración de índices.
- Playwright usa Chromium del cache local; si el puerto 4173 queda ocupado, es un `vite preview` huérfano de una run anterior (`lsof -ti :4173 | xargs kill` o reusarlo).
- Gotcha E2E: `getByText` de textos que son subcadena de otro (p. ej. `es.saved` vs `parentProfileHint`) viola strict mode → usar `{ exact: true }`.
- No hay test unitario; solo E2E.
- Mi modelo actual no lee imágenes: para revisar estética de SVG, pedir al usuario que mire un pantallazo (p. ej. guardado con Playwright en `/tmp/opencode/`).
- Issues #5–#11 siguen bloqueadas por dependencias.

## Cómo ejecutar

```bash
npm run dev
npm run build
npm run preview
npm run test:e2e
```

## Últimos commits

- `f0dbb51` docs: add ADR-0003 for template snapshot and update README
- `a72cc26` test: extract e2e helpers and cover routine template
- `03c8871` feat: apply morning school template with editable days and hours
- `765e287` chore: add project-local opencode permissions for issue workflow
