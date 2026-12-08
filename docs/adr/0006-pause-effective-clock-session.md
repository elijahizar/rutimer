# ADR-0006 — Pausa como reloj efectivo descontando tiempo pausado

- **Estado**: Aceptado
- **Fecha**: 2026-12-08
- **Issues**: #8
- **Reemplaza a**: ninguna
- **Reemplazada por**: ninguna

## Contexto

La issue #8 pide pausar la rutina desde el dashboard («suspende el reloj y
las señales; reanudar restaura el estado») y que la sesión por niño —incluidas
las pausas— se restaure al reabrir la app en la misma ventana (PRD US-3/US-7).
El motor (ADR-0004) es puramente derivable: cada tick recalcula desde
`Date.now()`, sin contadores. Una pausa implementada con timers detenidos o
estado mutable del motor rompería esa propiedad y la restauración gratis.

El esquema del PRD §4 define `DayLog.session { startedAt, pausedAt?,
resumedAt? }`: la pausa ya tiene dónde persistirse, pero dos campos sueltos
no acumulan varias pausas.

## Decisión

La pausa es un **desplazamiento del reloj**, no un estado del motor:

- `session.pausedAt` definido ⇒ pausa activa: el motor usa `pausedAt` como
  `now` (congelado). Nada avanza, nada vence, ninguna señal se dispara.
- Al reanudar se acumula la duración en `session.pausedMs` (campo nuevo,
  opcional) y se limpia `pausedAt`; el motor usa `realNow − pausedMs`.
  El reloj continúa exactamente donde se congeló y la rutina se extiende
  el tiempo total pausado (ventanas, avisos y aceptaciones incluidos).

Todo vive en `lib/session.ts` (puro) y `DayLog.session`, así la recarga
restaura la pausa gratis: el motor re-deriva desde el log persistido. Las
señales esperan a que el log del día esté cargado (`loading`) para saber si
hay pausa, y en pausa solo trackean la tarea previa: al reanudar no se
replica el anuncio de inicio. Reanudar no exige gate (el niño debe poder
continuar su rutina); pausar y saltar sí, con el gate rápido de
multiplicación; la salida a edición mantiene el PIN completo (ADR-0002).

El selector de perfiles (US-7) usa el reloj REAL: un niño pausado sigue
listado mientras su rutina esté en ventana real; pasada la gracia real, la
rutina se considera terminada aunque hubiera pausa activa.

## Alternativas descartadas

- **Detener el intervalo del motor**: rompe el ancla al reloj del sistema y
  exige reconstrucción de estado al reanudar; peor con recargas.
- **Desplazar `startedAt`/ventanas de las tareas**: muta datos derivables y
  ensucia el registro del día (la hora real de la rutina se pierde).
- **Acumular pausas en `pausedAt`/`resumedAt` reutilizados**: pierde el
  total tras la segunda pausa; por eso se añade `pausedMs`.

## Consecuencias

### Positivas

- Cero estado extra en el motor: la pausa es solo un dato persistido y una
  aritmética de epoch; catch-up y restauración siguen gratis.
- `missed`/`untracked` y las señales se comportan con el reloj efectivo:
  durante la pausa nada vence y nada suena.

### Costes y riesgos

- `RoutineSession` gana un campo opcional (`pausedMs`) sobre el esquema del
  PRD §4: extensión compatible (no renombra entidades ni rompe logs viejos).
- Una pausa olvidada mantiene la rutina «viva» mientras la ventana real no
  cierre; aceptado: el dashboard muestra «Rutina en pausa» con reanudar
  visible y sin gate.

## Verificación

- Unit: `src/lib/session.test.ts` (congelado, acumulación multi-pausa,
  idempotencia) y `activeChildIds` en `engine.test.ts`.
- E2E: `tests/e2e/child-session.spec.ts` — pausa congelada (cuenta atrás y
  señales), restaurada tras recargar, continuación exacta al reanudar,
  missed diferido al vencer la aceptación efectiva.

## Historial

- 2026-12-08 — Aceptado al cerrar #8.
