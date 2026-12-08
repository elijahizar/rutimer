# Handoff — siguiente sesión

- **Fecha**: 2026-12-08
- **Repo**: `/home/elijah/Documents/Projects/rutimer`
- **Branch**: `main`
- **Estado**: limpio, todo empujado.
- **Issues cerrados**: #1, #2, #3, #4.
- **Issue siguiente**: #5 — «ExecutionEngine + dashboard del modo niño (sin audio)» (desbloqueada; #6–#11 siguen detrás de ella).

## Skills obligatorios

- **`karpathy-guidelines`**: cargar al iniciar sesión (el ID funciona; si falla, leer `.opencode/skills/karpathy-guidelines/SKILL.md` y aplicar sus 4 reglas).
- **`caveman`**: activar cuando el usuario lo pida o cuando el contexto lo permita.

## Skills propuestas para la sesión de #5

- **`grilling`/`grill-with-docs`** si #5 tiene decisiones abiertas (p. ej. cómo simular/atar el reloj en tests E2E sin flakiness).
- **`tdd`**: el motor es el candidato perfecto para red-green: funciones puras (`resolver rutina activa`, `tarea en curso`, `catch-up`) testeables con vitest ANTES del loop de 1 Hz.
- **`diagnose`**: si aparece regresión de persistencia o render.

## Qué hay hecho (hasta #4)

1. **PWA shell** (#1) — Vite + React + TS + Tailwind, vite-plugin-pwa offline total, tokens cartoon, i18n único en `src/i18n/es.ts`, Zustand + Dexie. ADR-0001.
2. **Onboarding + parental gate** (#2) — PIN 4 dígitos (SHA-256 + salt), primer perfil (12 avatares), arranque en Modo Niño, Modo Padre con PIN de sesión. ADR-0002.
3. **Plantillas + biblioteca** (#3) — 28 tareas (`suggestedMinutes`), plantilla «Mañana colegio», `TaskIcon` (28 SVG), `TimePicker` (−5/+5), `DayChips`, `applyTemplate` con guard por `templateId`. ADR-0003.
4. **Editor completo + «Rutina de noche»** (#4) — commits `a8474b6`…(ver git log):
   - `RoutineTask.durationMinutes` (snapshot de `suggestedMinutes`; ventana de la tarea para solapes). ADR-0003 actualizado (historial).
   - Plantilla «Rutina de noche» 19:30–21:00 todos los días; «Lavarse la cara» → 07:10 para no auto-solapar la mañana.
   - `src/lib/routines.ts` (PURO + vitest 18 tests): `taskRange`, `findOverlappingTaskIds` (cruce estricto: tocar límite NO avisa), `routineSpan`, `findRoutineConflicts` (por día compartido), `suggestTaskStart`.
   - Store: `addRoutineTask` / `removeRoutineTask` / `renameRoutineTask` / `reorderRoutineTasks` (solo permutaciones completas) / `deleteRoutine`, patrón optimista + `put` inmediato.
   - `RoutineCard`: **orden manual por drag** (pointer events propios, sin deps; el estado del drag en un `useRef` + listeners en `document`), badge «Solapada» por tarea, badge de conflicto entre rutinas, rename inline (click en nombre), quitar tarea, eliminar rutina con confirmación inline, y `AddTaskForm` unificado (icono → nombre pre-relleno editable → hora por defecto = fin de la última).
   - E2E `routine-editor.spec.ts` (8 tests): plantilla noche, tarea custom, quitar, **drag** (ojo: `scrollIntoViewIfNeeded()` antes de `boundingBox()`, el asa queda bajo el pliegue), solape no bloqueante, conflicto entre rutinas (142 clicks −5 en cenar), eliminar con confirmación, editor tras PIN. Suite total **17/17** + vitest **18/18** (`npm run test:unit`).
   - Decisiones del grill (Q1–Q10) confirmadas por el usuario: pointer events propios; orden manual sin sort; solape contra todas las tareas recalculado por edición; `durationMinutes` snapshot; conflicto por cruce directo de spans (sin ventana de gracia); noche 19:30/20:00/20:20/20:30/20:40/21:00 todos los días; fix de mañana 07:10; eliminar rutina DENTRO de #4; vitest para funciones puras; flujo único de añadir tarea.

## Estructura actual

```
src/
├── App.tsx                 # Shell + boot + navegación
├── components/
│   ├── AddTaskForm.tsx     # Icono → nombre pre-relleno → hora (flujo único)
│   ├── Avatar.tsx
│   ├── ChildMode.tsx
│   ├── DayChips.tsx
│   ├── Logo.tsx
│   ├── ModeButton.tsx
│   ├── OnboardingFlow.tsx
│   ├── ParentGate.tsx
│   ├── ParentMode.tsx      # Rutinas por niño + conflictos + plantillas ×2
│   ├── PinInput.tsx
│   ├── RoutineCard.tsx     # Drag + avisos + delete + AddTaskForm
│   ├── TaskIcon.tsx        # 28 iconos SVG por iconId
│   ├── TaskRow.tsx         # handle/renombrar/quitar/hora/badge solape
│   └── TimePicker.tsx      # −5/+5, wrap 0–1439, formatMinutes
├── data/
│   ├── avatars.ts
│   ├── tasks.ts            # 28 tareas + getTaskSuggestedMinutes
│   └── templates.ts        # morning-school + night
├── db/database.ts          # Dexie: children/routines/dayLogs/settings
├── lib/
│   ├── pin.ts              # SHA-256 + salt
│   └── routines.ts         # PURO: rangos/solapes/conflictos/sugerencia
├── stores/app.ts           # + CRUD tareas, reorder, deleteRoutine
├── i18n/es.ts              # TODOS los textos
├── types.ts                # + RoutineTask.durationMinutes
└── index.css               # tokens tema
src/lib/routines.test.ts    # vitest 18
vitest.config.ts            # solo src/** (E2E aparte)
tests/e2e/
├── helpers.ts              # + durationMinutes en StoredRoutine
├── onboarding.spec.ts      # 4
├── routine-template.spec.ts # 5
└── routine-editor.spec.ts  # 8
docs/adr/000{1,2,3}-*.md    # 0003 actualizado por #4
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

## Notas técnicas para #5

- El motor debe anclarse a `Date.now()` (el PRD §4 lo exige); las funciones puras del estilo `src/lib/routines.ts` (con `routineSpan` ya disponible) son el sitio para `resolveActiveRoutine`/`currentTask`/`catchUp`, testeables con vitest con timestamps fijos.
- `durationMinutes` de #4 define las ventanas de tarea: fin de tarea = `startMinutes + durationMinutes`; la ventana de gracia de la rutina es ±30 min sobre primera/última (PRD US-5).
- `DayLog`/`RoutineSession` están tipados en `src/types.ts` pero aún SIN uso: #5 ya puede persistir sesión (AC: estado serializable).
- `ChildMode.tsx` es hoy un placeholder honesto («en construcción»): reemplázalo por el dashboard sin tocar el gate.
- Gotcha E2E #4 aprendido: antes de cualquier drag manual con `mouse.*`, `scrollIntoViewIfNeeded()` (el asa puede quedar fuera del viewport y `elementFromPoint` devuelve null en silencio).
- Gotcha E2E: `es.taskNames` que existen en DOS rutinas (p. ej. «Lavarse los dientes» en mañana y noche) rompen `getByRole('listitem').filter({ hasText })` en strict mode → scoping por tarjeta o `.first()`.
- Los tests de reloj a 1 Hz serán esquivos en E2E: crear la rutina con tarea 1 min en el futuro (TimePicker) y `expect` con retries; mejor cubrir la lógica en vitest con horas sintéticas.
- `savedAt` dispara «Guardado en el dispositivo»: espéralo antes de recargar en E2E.

## Riesgos y notas

- **`.opencode/opencode.json`**: el harness de OpenCode lo reescribe (colapsa permisos) y otro proceso lo restaura/commitea; pelearon durante la sesión de #4. Quedó restaurado en `main`; si vuelve a pasar, no lo arrastres a tus commits (usa `git add` con rutas explícitas, nunca `-A`) y decide el usuario.
- `loadSettings()` no crea fila por defecto (solo al terminar onboarding).
- Playwright usa Chromium del cache local; si el puerto 4173 queda ocupado: `lsof -ti :4173 | xargs kill`.
- Mi modelo no lee imágenes: pantallazos de #4 en `/tmp/opencode/editor-main.png` y `/tmp/opencode/editor-add-task.png` por si el usuario quiere revisar estética (pedírselo).
- `npm run test:unit` (vitest) y `npm run test:e2e` (build + playwright) son las dos suites; mantener ambas verdes.

## Verificación estándar (toda issue)

1. `npm run build`
2. `npm run test:unit` (hoy 18/18)
3. `npm run test:e2e` (hoy 17/17)
4. Flujo manual en `npm run preview`
5. `git status` limpio al final; commitear/empujar; marcar checkboxes + comentario ≤ 3 líneas en la issue.

## Últimos commits

- `feat: snapshot task duration, add night template, fix morning spacing`
- `feat: pure overlap/conflict helpers with unit tests (vitest)`
- `feat: store actions for task CRUD, reorder and routine deletion`
- `feat: full routine editor with drag reorder and overlap warnings`
- `test: e2e coverage for routine editor and night template`
