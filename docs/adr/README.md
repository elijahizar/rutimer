# ADRs — Registro de decisiones de arquitectura

Decisiones arquitectónicas de Rutimer, en formato ADR (Architecture Decision Record). Cada archivo documenta una decisión, su contexto, alternativas y consecuencias.

| ADR | Título | Estado | Fecha |
|---|---|---|---|
| [0001](0001-base-local-first-pwa.md) | Base local-first: PWA estática con IndexedDB | Aceptado | 2026-12-08 |
| [0002](0002-onboarding-pin-parental-gate.md) | Onboarding, PIN del padre y gate de sesión | Aceptado | 2026-12-08 |
| [0003](0003-task-library-template-snapshot.md) | Biblioteca de tareas, plantilla «Mañana colegio» y snapshot al aplicar | Aceptado | 2026-12-08 |
| [0004](0004-execution-engine-system-clock.md) | ExecutionEngine anclado al reloj del sistema | Aceptado | 2026-12-08 |
| [0005](0005-signals-jingles-sequential-queue.md) | Señales: jingles sintetizados in-repo y cola secuencial | Aceptado | 2026-12-08 |
| [0006](0006-pause-effective-clock-session.md) | Pausa como reloj efectivo descontando tiempo pausado | Aceptado | 2026-12-08 |
| [0007](0007-weekly-star-streak-derived.md) | Semana estelar, racha y meta derivadas del calendario | Aceptado | 2026-12-09 |

## Cuándo escribir un ADR

Escribe un ADR cuando la decisión:

- Afecta a más de un módulo o a la estructura del proyecto (stack, persistencia, estrategia offline, seguridad, i18n, tema).
- Es costosa de revertir o condiciona issues futuras.
- Tiene alternativas razonables que conviene dejar registradas.

No hace falta ADR para detalles de implementación locales, nombres de funciones o estilos que ya siguen una convención existente.

## Cómo mantenerlos

1. **Un archivo por decisión**, numerado secuencialmente: `NNNN-titulo-corto.md` (minúsculas, guiones).
2. **No se reescribe la historia**: si una decisión cambia, crea un ADR nuevo y marca el anterior como `Reemplazado por NNNN`.
3. Actualiza este índice al añadir o cambiar el estado de un ADR.
4. Estados válidos: `Propuesto`, `Aceptado`, `Rechazado`, `Reemplazado`, `Obsoleto`.
5. Al cerrar una issue que introduce o cambia una decisión arquitectónica, incluye el ADR en el mismo commit o en uno inmediatamente anterior.

## Plantilla mínima

```markdown
# ADR NNNN — Título

- **Estado**: Propuesto | Aceptado | ...
- **Fecha**: YYYY-MM-DD
- **Issues**: #N
- **Reemplaza a**: NNNN | ninguna
- **Reemplazada por**: NNNN | ninguna

## Contexto

## Decisión

## Alternativas descartadas

## Consecuencias

### Positivas

### Costes y riesgos

## Verificación

## Historial
```
