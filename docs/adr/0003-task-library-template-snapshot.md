# ADR 0003 — Biblioteca de tareas, plantilla «Mañana colegio» y snapshot al aplicar

- **Estado**: Aceptado
- **Fecha**: 2026-12-08
- **Issues**: #3
- **Reemplaza a**: ninguna
- **Reemplazada por**: ninguna

## Contexto

La issue #3 introduce la primera forma de crear rutinas: una biblioteca de
28 tareas típicas con icono SVG propio y duración sugerida, y la plantilla
«Mañana colegio» (07:00–08:00, lunes a viernes) que el padre aplica desde el
Modo Padre. Tres decisiones del producto condicionan el diseño:

- Los textos de UI viven exclusivamente en `src/i18n/es.ts` (AGENTS.md).
- Cada edición persiste en ≤ 500 ms, sin botón «guardar».
- La misma plantilla no puede duplicarse para el mismo niño.

El modelo de `Routine`/`RoutineTask` ya está fijado por el PRD §4; el esquema
de Dexie no debe cambiar índices.

## Decisión

1. **Biblioteca como datos + nombres en i18n** (patrón avatares de #2):
   `src/data/tasks.ts` define 28 entradas con `id`, `iconId` y
   `suggestedMinutes`; los nombres visibles viven en `es.taskNames` indexados
   por `TaskLibraryId` (unión de literales, total por tipado). Los iconos son
   28 SVG lineales propios en `src/components/TaskIcon.tsx` (viewBox 24×24,
   `currentColor`), sin emoji ni CDN.
2. **Snapshot al aplicar**: `applyTemplate()` copia a la rutina el nombre (el
   string actual de `es.taskNames`), el `iconId` y la duración
   (`suggestedMinutes` → `RoutineTask.durationMinutes`) de cada tarea de la
   plantilla, y genera `id` nuevos por tarea. Cambios futuros en la
   biblioteca no reescriben rutinas guardadas. `useTTS` se fija a `true`
   (la voz es requisito del producto) y `soundPresetId` queda sin definir
   hasta la issue de sonidos. La duración viaja con la tarea porque define
   su ventana: los avisos de solapamiento de #4 se calculan sobre el
   snapshot, no sobre la biblioteca viva.
3. **`Routine.templateId?`** para detectar duplicados: campo opcional sin
   índice; si ya existe una rutina con el mismo `childId` + `templateId`,
   `applyTemplate()` no hace nada y el CTA desaparece de la UI.
4. **Horas fijas**: la plantilla define `startMinutes` (minutos desde
   medianoche, enteros, 07:00 → 420 … 08:00 → 480) y días `[1,2,3,4,5]`.
   El selector de hora es propio (`TimePicker`): botones táctiles −5/+5 con
   wrap 0–1439, sin `input[type=time]`.
5. **Persistencia inmediata**: `setRoutineDays()` y `setTaskStart()` hacen
   `set` optimista en Zustand seguido de `db.routines.put()` en la misma
   interacción; `init()` carga `db.routines` al arrancar. Sin botón guardar.

## Alternativas descartadas

| Alternativa | Por qué se descarta |
|---|---|
| Guardar el `name` dentro de `src/data/tasks.ts` | Rompe la convención de i18n único y duplicaría la fuente de textos; el patrón avatares ya resuelve esto con `es.avatarNames`. |
| Referencias vivas a la biblioteca (guardar solo `taskId`) | Cambios en la biblioteca reescribirían rutinas guardadas; el PRD pide snapshot. |
| Detectar duplicados por nombre de rutina | Frágil: renombrar la rutina rompería la detección. `templateId` es explícito y barato. |
| `input[type=time]` nativo | UX pobre en tablet táctil para 4–8 años de uso indirecto (lo manipula el padre, pero se pidió picker propio de pasos de 5 min). |
| Tercer paso de onboarding con la plantilla | Decisión de producto: el CTA vive en Modo Padre para no alargar el primer arranque. |
| Editor completo de rutinas en #3 | Scope creep: la edición libre llega en issues posteriores. |

## Consecuencias

### Positivas

- El padre pasa de instalación a rutina activa en un tap + ajustes finos.
- Las rutinas guardadas son autónomas: no dependen de la biblioteca para
  renderizarse (nombre e icono viajan con ellas).
- Sin migración de Dexie: `templateId` es un dato más del registro.

### Costes y riesgos

- Un cambio de nombre en la biblioteca solo afecta a aplicaciones futuras;
  las rutinas existentes conservan el nombre antiguo (intencional, pero hay
  que tenerlo presente en futuras issues de edición).
- `es.taskNames` debe cubrir todas las entradas de `TASK_LIBRARY`; el tipado
  `Record<TaskLibraryId, string>` obliga a mantenerlas sincronizadas en
  compilación.

## Verificación

Suite E2E `tests/e2e/routine-template.spec.ts` (Playwright contra build de
producción):

- Aplicar la plantilla desde setup limpio crea una rutina con 8 tareas,
  `startMinutes` `[420…480]` enteros, días `[1,2,3,4,5]` y `templateId`.
- La biblioteca abierta muestra ≥ 25 tareas.
- Marcar sábado y sumar +5 a una tarea persisten tras recargar (IndexedDB).
- El CTA desaparece tras aplicar: no hay duplicado para el mismo niño.

## Historial

| Fecha | Cambio |
|---|---|
| 2026-12-08 | Creación tras completar la issue #3. |
| 2026-12-08 | #4: la snapshot incluye `durationMinutes` (rango de la tarea para los avisos de solapamiento); se añade la plantilla «Rutina de noche» (19:30–21:00, todos los días) y «Lavarse la cara» pasa a 07:10 para no solapar con «Despertarse». |
