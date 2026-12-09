# ADR-0007 — Semana estelar, racha y meta derivadas del calendario

- **Estado**: Aceptado
- **Fecha**: 2026-12-09
- **Issues**: #9
- **Reemplaza a**: ninguna
- **Reemplazada por**: ninguna

## Contexto

La issue #9 pide meta semanal por niño con premio, progreso y celebración
en el dashboard, y en Modo Padre registro diario + resumen semanal
(estrellas, racha actual, mejor racha, grid día × tarea). El PRD fija:
semana lunes→domingo con reinicio del contador el lunes 00:00; racha =
días con ≥ 80 % de tareas a tiempo (redondeando hacia arriba) en días con
rutina activa; `skipped` no rompe la racha; catch-up no penaliza.

Guardar contadores («estrellas de la semana», «racha actual») implicaría
migrarlos cada lunes y reconciliar tras recargas — estado duplicado que el
motor ya evita derivándolo (ADR-0004).

## Decisión

Todo se **deriva en caliente de los `DayLog`** (`src/lib/week.ts`, puro):

- **Semana**: ventana de calendario `weekStartMs` (lunes 00:00 local; los
  domingos pertenecen a la semana anterior). El «reinicio del contador» es
  simplemente que el lunes la ventana cambia: nada almacenado.
- **Racha**: solo se evalúan días CON log (rutina observada; un día sin
  uso no rompe nada — el fin de semana no castiga la rutina del colegio).
  Éxito del día: `on_time ≥ ceil(0.8 × evaluables)`. Evaluables = entradas
  ni `skipped` (decisión del padre) ni `missed untracked` (catch-up). Las
  días neutros (todo excluido) no cuentan ni rompen. La racha actual se
  evalúa hacia atrás desde HOY en vivo: si hoy ya falla, cuenta 0.
- **Celebración de la meta**: una sola por semana, con marcador persistido
  `Child.goalCelebratedWeek` ('YYYY-MM-DD' del lunes) en vez de detectar
  la transición — si la meta se alcanza con la app cerrada, la primera
  apertura celebra; una recarga no repite. La celebración usa la cola
  global de audio (jingle `goal-reached` → voz) más confeti CSS.

`DayLog` sigue siendo la única fuente; `Child` gana un campo opcional
(`goalCelebratedWeek`) — extensión compatible con el esquema del PRD §4.

## Alternativas descartadas

- **Contadores almacenados** (`weeklyStars`, `streak`): requieren
  migración/reinicio programado y reconciliación tras recargas.
- **Evaluar días programados sin log como fallo**: castiga días en que la
  tablet ni se encendió; sin datos no hay juicio.
- **Celebrar solo la transición observada**: se pierde la fiesta si la
  estrella decisiva se ganó con la app cerrada (y recargar repetiría si
  se celebrara «al verla alcanzada»).

## Consecuencias

### Positivas

- Cero migraciones: la semana y la racha siempre coinciden con los logs.
- La evaluación en vivo refleja el día tal cual va (el padre ve hoy).

### Costes y riesgos

- La racha actual puede oscilar dentro del día (0 con un fallo temprano).
  Aceptado: es un resumen para el padre, no feedback del niño.
- La mejor racha crece con los logs retenidos; la purga de #10 la acotará
  a ~180 días.

## Verificación

- Unit: `src/lib/week.test.ts` (17) — límites de semana, exclusión de
  semana pasada, ceil(80 %), skipped/untracked, rachas con huecos.
- E2E: `tests/e2e/weekly-goal.spec.ts` (3) — meta+premio editables,
  progreso, confeti/jingle una vez por semana, chips, registro de hoy con
  «Sin seguimiento», grid día × tarea, contador a cero el lunes siguiente.

## Historial

- 2026-12-09 — Aceptado al cerrar #9.
