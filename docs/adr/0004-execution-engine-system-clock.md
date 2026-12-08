# ADR 0004 — ExecutionEngine anclado al reloj del sistema

- **Estado**: Aceptado
- **Fecha**: 2026-12-08
- **Issues**: #5
- **Reemplaza a**: ninguna
- **Reemplazada por**: ninguna

## Contexto

La issue #5 introduce el corazón de la app (PRD §4, US-5): resolver qué rutina
del niño está activa, qué tarea está en curso, y alimentar el dashboard con
cuenta atrás a 1 Hz. Requisitos duros:

- **Anclaje a `Date.now()`** (±1 s), nunca a contadores acumulativos: los
  navegadores ralentizan timers en segundo plano; el reloj es la única verdad.
- **Catch-up**: abrir con la rutina avanzada salta a la tarea en curso.
- **Estado serializable**: recargar a mitad de rutina restaura la sesión.
- **Horas fijas** en minutos desde medianoche (PRD §4) y ventana de gracia
  de ±30 min sobre el span de la rutina (US-5).

`src/lib/routines.ts` (#4) ya ofrece las funciones puras de rangos
(`taskRange`, `routineSpan`) y `DayLog`/`RoutineSession` ya están tipados.

## Decisión

1. **Cálculo puro, sin estado acumulado** (`src/lib/engine.ts`): todo el
   motor es una función de `(now, routines)`. `resolveActiveRoutine` filtra
   por día asignado + gracia; `resolveTaskAt` busca la ventana
   `[inicio, inicio + duración)` que cubre `now`. Catch-up y restauración
   tras recargar salen gratis: basta recomputar. Sin DOM, ni store, ni
   timers → 25 tests vitest con epochs sintéticos.
2. **Día asignado = hoy o ayer (lineal)**: una tarea de las 23:50 con
   duración 30 min extiende su fin más allá de 1439 (convención de #4). El
   motor evalúa también las rutinas de AYER en minutos del día asignado
   (`now − medianoche de ayer`); la aritmética excluye solas las rutinas de
   ayer que no cruzan medianoche. DST seguro: los minutos se miden contra
   la medianoche local real, no con `+1440` fijo.
3. **Desempates deterministas**: con dos rutinas activas gana la de menor
   inicio absoluto (la que empezó primero, PRD US-2); con ventanas de tarea
   solapadas (avisadas en el editor, no bloqueadas) gana la tarea que
   empezó más tarde.
4. **Loop de 1 Hz** (`src/hooks/useExecutionEngine.ts`):
   `setInterval(1000)` que RECALCULA desde `Date.now()` en cada tick (jamás
   decrementa restos) + tick inmediato en `visibilitychange`. Las
   transiciones ocurren en su hora fija con ±1 s, aunque el tab haya estado
   en segundo plano.
5. **Sesión serializable vía `DayLog`**: al resolverse una rutina activa
   (auto-arranque, catch-up o recarga), `ensureDayLog` crea —idempotente—
   el registro del día (`${childId}:${YYYY-MM-DD}`, `routineId`,
   `session.startedAt` = inicio programado de la rutina, no el momento de
   abrir la app). No se persiste ningún otro estado del motor: todo es
   derivable del reloj.
6. **Reloj controlado en E2E** (`page.clock` de Playwright):
   `install` un minuto antes del objetivo, `pauseAt` en el instante exacto
   y `fastForward` para saltar a las horas de tarea. Transiciones
   deterministas, sin esperas reales de ~60 s.

## Alternativas descartadas

| Alternativa | Por qué se descarta |
|---|---|
| Contadores acumulativos (decrementar restos por tick) | Deriva con el throttling de timers en segundo plano; el PRD exige anclaje al reloj. |
| Persistir el estado completo del motor en IndexedDB | Redundante: todo es función de `(now, routines)`; solo la sesión del día necesita registro. |
| Evaluar solo las rutinas de HOY | Una rutina de las 23:50 moriría a medianoche; la resolución lineal de #4 ya extiende ventanas pasadas las 00:00. |
| Esperas reales de ~60 s en E2E | Esquivas y lentas; `page.clock` da la misma cobertura de transición sin reloj real. |
| Máquina de estados con eventos programados (`setTimeout` por tarea) | Mismo problema de throttling; un recalculo por tick es más simple y siempre correcto. |

## Consecuencias

### Positivas

- Catch-up, restauración tras recarga y despertar de segundo plano son el
  MISMO código: recomputar desde `now`.
- Tests del motor puramente unitarios (25) + E2E deterministas (4).
- `session.startedAt` programado hace la sesión reproducible e idempotente.

### Costes y riesgos

- `resolveActiveRoutine` corre cada segundo sobre todas las rutinas del
  niño: O(n) trivial para uso familiar, sin optimización necesaria.
- El gap entre tareas (hueco) y la gracia previa/posterior muestran estados
  «sin tarea en curso»; el dashboard los cubre con «próxima tarea» /
  «rutina terminada» (sin penalización visual, US-6).
- La cuenta atrás solo avanza con la app abierta: es el modelo de producto
  (dashboard activo, sin push).

## Verificación

- Vitest `src/lib/engine.test.ts` (25): gracia ±30, auto-arranque, catch-up,
  transición exacta en límite de ventana, cruce de medianoche (23:50–00:20),
  desempates, `formatCountdown`.
- E2E `tests/e2e/child-dashboard.spec.ts` (4) con `page.clock`: pre-inicio →
  arranque a las 07:00 → transición a las 07:12; catch-up a las 07:26 con
  `DayLog` correcto y recarga sin duplicar; idle con y sin próxima rutina.

## Historial

| Fecha | Cambio |
|---|---|
| 2026-12-08 | Creación tras completar la issue #5. |
