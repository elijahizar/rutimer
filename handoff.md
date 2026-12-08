# Handoff — siguiente sesión

- **Fecha**: 2026-12-08
- **Repo**: `/home/elijah/Documents/Projects/rutimer`
- **Branch**: `main`
- **Estado**: limpio, todo empujado.
- **Issues cerrados**: #1, #2.
- **Issue siguiente**: #3 — «Plantilla "Mañana colegio" + biblioteca de tareas».

## Skills obligatorios

- **`karpathy-guidelines`**: cargar al iniciar sesión. Si el ID no está disponible, leer `.opencode/skills/karpathy-guidelines/SKILL.md` y aplicar sus 4 reglas: pensar antes, simplicidad, cambios quirúrgicos, verificación.
- **`caveman`**: activar cuando el usuario lo pida o cuando el contexto lo permita.

## Qué hay hecho

1. **PWA shell** (#1)
   - Vite + React + TS + Tailwind.
   - `vite-plugin-pwa`, manifest, SW precache, offline total.
   - Tokens cartoon en `src/index.css`.
   - Textos en `src/i18n/es.ts`.
   - Zustand + Dexie conectados.
   - ADR-0001.

2. **Onboarding + parental gate** (#2)
   - PIN de padre: 4 dígitos, doble confirmación.
   - Hash `SHA-256` + `pinSalt` aleatorio con `crypto.subtle`.
   - `Settings.pinSalt` nuevo campo; sin migración de índices.
   - Primer perfil de niño: nombre + 12 avatares SVG propios.
   - `useAppStore` en `src/stores/app.ts`.
   - Onboarding solo si no hay configuración completa.
   - App arranca en Modo Niño tras recarga.
   - Entrar al Modo Padre pide PIN; desbloqueo solo de sesión, no persistente.
   - ADR-0002.
   - Commit: `0da8e15` + `bda66c6`.
   - Playwright E2E: 4/4 verde.
   - `npm run test:e2e` pasa.

## Estructura actual

```
src/
├── App.tsx                 # Shell + boot + navegación
├── components/
│   ├── Avatar.tsx
│   ├── OnboardingFlow.tsx
│   ├── ParentGate.tsx
│   ├── ParentMode.tsx
│   ├── ChildMode.tsx
│   ├── PinInput.tsx
│   ├── Logo.tsx
│   └── ModeButton.tsx
├── data/avatars.ts         # 12 avatares SVG propios
├── db/database.ts           # Dexie, tablas children/routines/dayLogs/settings
├── lib/pin.ts               # SHA-256 + salt
├── stores/app.ts            # settings, children, mode, parentUnlocked
├── i18n/es.ts               # TODOS los textos
├── types.ts                 # modelo de dominio
└── index.css                # tokens tema
tests/e2e/onboarding.spec.ts # 4 tests Playwright
playwright.config.ts
docs/adr/0001-base-local-first-pwa.md
docs/adr/0002-onboarding-pin-parental-gate.md
```

## Reglas no negociables

- Sin backend, sin cuentas, sin sync.
- Sin notificaciones push.
- Horas fijas por tarea.
- Público 4–8 años: iconos grandes, voz, sin penalizaciones visuales.
- Solo español, todo texto en `src/i18n/es.ts`.
- Estética cartoon viva, tokens solo en `src/index.css`.
- Modo Niño separado del Modo Padre, con parental gates.
- IndexedDB, no `localStorage`.
- CSP estricta, sin CDN, sin `eval`.
- Commits pequeños, convencionales, en inglés, directo a `main`.
- No modificar `docs/PRD.md`.

## Siguiente tarea: issue #3

**Fuente**: `gh issue view 3 --repo elijahizar/rutimer`.

### Decisión confirmada

1. Template CTA vive en Modo Padre, **no** añadir tercer paso al onboarding.
2. Time picker propio, táctil, pasos de 5 min, `−5` / `+5`. No usar `input[type=time]`.
3. Plantilla «Mañana colegio» con 8 tareas:
   - 07:00 despertarse
   - 07:05 lavarse la cara
   - 07:15 vestirse
   - 07:25 desayunar
   - 07:45 lavarse los dientes
   - 07:50 zapatos
   - 07:55 mochila
   - 08:00 salir
4. Biblioteca de 28 tareas típicas, con icono SVG propio, nombre y duración sugerida.
5. Días por defecto: lunes a viernes (`[1,2,3,4,5]`).
6. Al aplicar plantilla, rutina queda activa y visible.
7. Al aplicar, copiar nombre + icono de biblioteca a la rutina (snapshot). Cambios futuros en biblioteca no reescriben rutinas guardadas.
8. Sin duplicados de la misma plantilla por niño.
9. Sin scope creep: no editor completo, no segunda plantilla, no child dashboard. Eso va en #4/#5.

### Criterios de aceptación

- Biblioteca ≥ 25 tareas con icono SVG, nombre y duración sugerida.
- Plantilla «Mañana colegio» completa 07:00–08:00.
- Aplicar plantilla crea rutina activa y visible.
- Chips de días `L M X J V S D`.
- Time-picker táctil pasos de 5 min por tarea.
- Cambios persistidos ≤ 500 ms, sin botón guardar.
- Horas almacenadas como minutos desde medianoche.
- Listado de rutinas por niño visible en modo padre.

### Archivos a crear/modificar

**Nuevos**
- `src/data/tasks.ts` — 28 tareas con `id`, `iconId`, `name`, `suggestedMinutes`.
- `src/data/templates.ts` — plantilla con 8 tareas y días.
- `src/components/TaskIcon.tsx` — 28 SVG lineales, `currentColor`, sin emoji ni CDN.
- `src/components/TimePicker.tsx` — `−5`/`+5`, wrap `0..1435`.
- `src/components/DayChips.tsx` — orden L M X J V S D, domingo = 0.
- `src/components/RoutineCard.tsx` — rutina, chips, tareas con icono + time picker.

**Modificar**
- `src/stores/app.ts`
  - cargar `db.routines` en `init()`
  - `applyTemplate(templateId, childId)`
  - `setRoutineDays(routineId, days)`
  - `setTaskStart(routineId, taskId, minutes)`
  - estado optimista + `db.routines.put()` inmediato
- `src/components/ParentMode.tsx` — sección «Rutinas»:
  - sin rutina → CTA de plantilla
  - tras aplicar → `RoutineCard`
  - biblioteca de tareas como lista de referencia, colapsable
  - listado agrupado por niño
- `src/i18n/es.ts` — textos nuevos.
- `tests/e2e/` — extraer helpers de onboarding a `helpers.ts` y añadir `routine-template.spec.ts`.

**Docs**
- ADR-0003 sobre snapshot de biblioteca al aplicar plantilla.
- Actualizar `docs/adr/README.md`.
- Actualizar `README.md` si cambia estructura o tests.

### Verificación

1. `npm run build`
2. `npm run test:e2e`
3. Flujo manual en `npm run preview`:
   - onboarding → parent → aplicar plantilla → editar día/hora → recargar.
4. Tests E2E deben cubrir:
   - aplicar plantilla desde setup limpio
   - rutina visible y biblioteca ≥ 25 tareas
   - IndexedDB con días `[1,2,3,4,5]`, 8 tareas, `startMinutes` enteros
   - toggle sábado → recargar → persiste
   - `+5` en tarea → recargar → persiste
   - no duplicar plantilla para el mismo niño
5. `git status` limpio al final.

## Cómo ejecutar

```bash
npm run dev
npm run build
npm run preview
npm run test:e2e
```

## Riesgos y notas

- `loadSettings()` ya no crea fila por defecto: la fila se escribe solo al terminar onboarding.
- `Settings.pinSalt` nuevo campo, sin migración de índices.
- Playwright usa Chromium descargado en cache local.
- No hay test unitario; solo E2E.
- Si el skill `karpathy-guidelines` no carga por ID, leer `.opencode/skills/karpathy-guidelines/SKILL.md`.
- Issue #3 está abierta. #4 a #11 siguen bloqueadas por dependencias.

## Últimos commits

- `d0bc21d` docs: restore karpathy skill and make it mandatory
- `bda66c6` test: add playwright e2e for onboarding gate
- `0da8e15` feat: add onboarding pin and child profile with parent gate
- `d892ddf` docs: add ADR-0001 for local-first PWA architecture
