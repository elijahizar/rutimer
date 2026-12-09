---
name: session-boot
description: Bootstrap de sesión de Rutimer - retoma el trabajo donde lo dejó la sesión anterior leyendo handoff.md y la siguiente issue del tracker. Use cuando el usuario diga "continúa", "sigue", "retoma", "issue N", "continua con issue", o al iniciar cualquier sesión de trabajo en este repo, sin que haya que pedírselo.
---

# Session Boot — arranque y cierre de sesión

El objetivo de este skill es que cualquier sesión nueva arranque con TODO el
contexto (estado, diseño, gotchas) y el mínimo consumo de tokens, y que al
cerrar deje la siguiente sesión autocontenida.

## Quick start

1. Lee `handoff.md` COMPLETO — es la única lectura completa permitida del
   arranque. Contiene estado, diseño pre-digerido de la siguiente issue,
   mapa de lectura y gotchas.
2. Abre la issue «Siguiente» que indica: `gh issue view <N> --repo elijahizar/rutimer`
   (o `gh api repos/elijahizar/rutimer/issues/<N>` si el comando falla).
3. Obedece sus reglas anti-token durante TODA la sesión (abajo).

Nunca esperes a que el usuario pida leer el handoff: es tu primera acción.

## Durante la sesión (Karpathy operacionalizado)

- Cada criterio de aceptación → objetivo verificable: escribe el test que
  falla, implementa, hazlo pasar. Sin criterio débil del tipo «que funcione».
- Si llevas 200 líneas y podrían ser 50, reescribe.
- Cada línea cambiada debe rastrear a la issue: nada de «mejoras» de código
  adyacente, solo limpia lo que tu propio cambio deje huérfano.
- Ambigüedad o criterio imposible → pregunta; no desvíes ni inventes lógica.
- Scope: solo lo que pide la issue. Los placeholders son honestos, no fachadas.

## Anti-token (reglas duras)

- `handoff.md` ya digirió el dominio: confía en su mapa; no re-explores.
- Lee archivos por secciones: `grep` + `read` con offset. Nada de archivos
  enteros salvo que el mapa lo diga.
- `docs/PRD.md`: solo las líneas citadas por la issue o el handoff.
- Comandos con output grande: filtra con `tail`/`grep`.
- Los specs E2E importan de `tests/e2e/{helpers,stubs}.ts`; no reescribas
  stubs ni leas specs enteros para copiar patrones.

## Tipados (Pocock)

- `any` nuevo: prohibido. En boundaries (`page.evaluate`, seeds, IndexedDB)
  usa `unknown` + narrowing.
- Maps literales → `satisfies` (patrón de `src/i18n/es.ts`).
- Estados nuevos → discriminated unions (patrones `TaskStatus`, `SignalsMode`).
- Export de `src/lib` → return type explícito.
- Switch exhaustivo: cubre cada caso, usa `never` como check (patrón
  `markClasses` en `WeeklySummary.tsx`).
- Lógica pura en `src/lib` + vitest; componentes delgados que solo renderizan.

## Cierre autocontenido (fin de cada issue)

1. Verifica: `npm run build` → `npm run test:unit` → `npm run test:e2e`
   (este último incluye build: NUNCA sirvas un dist obsoleto a Playwright).
2. Commits pequeños y convencionales, push a `main`, checkboxes marcados y
   comentario ≤ 3 líneas en la issue.
3. **Refresca `handoff.md`**: fecha, issues cerradas, siguiente issue,
   diseño pre-digerido de la SIGUIENTE issue (si ya conoces el dominio,
   dale la vuelta sin releer código), gotchas nuevos con su fix, contadores
   de tests y mapa de lectura actualizado.
4. El handoff resultante debe bastar para que la próxima sesión arranque
   con este mismo skill y cero exploración.

Referencias (no duplicadas aquí): reglas no negociables y workflow por
issue en `AGENTS.md`; decisiones arquitectónicas en `docs/adr/`.
