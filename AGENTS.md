# AGENTS.md — instrucciones para agentes de desarrollo

## Qué es Rutimer

PWA local-first de rutinas diarias para niños de 4–8 años. El padre configura rutinas con **horas fijas por tarea**; el niño las sigue en una tablet/móvil compartido de la casa mediante un **dashboard activo**: tarea actual, cuenta atrás, iconos grandes, jingles y voz (TTS). El niño marca «¡Hecho!» y gana estrellas; el padre revisa el registro semanal.

**Fuente de verdad**: `docs/PRD.md` (léelo completo antes de tocar código), las issues de GitHub (`elijahizar/rutimer`) y los ADRs en `docs/adr/` (decisiones arquitectónicas ya tomadas: no las contradigas sin un ADR nuevo).

## Skills obligatorios

- **`session-boot`** — cárgalo al INICIO de toda sesión de trabajo en este repo, antes de cualquier tool call: bootstrap desde `handoff.md` (estado + diseño + gotchas) sin que el usuario lo pida. Al cerrar una issue, refresca `handoff.md` para la siguiente sesión.
- **`karpathy-guidelines`** — cárgalo en toda sesión antes de tocar código y mantenlo activo. Si el ID no está disponible, aplica las reglas del archivo `.opencode/skills/karpathy-guidelines/SKILL.md`.
- **`caveman`** — úsalo cuando el usuario lo pida o cuando el contexto lo permita.

## Decisiones de producto NO negociables

Estas decisiones están cerradas por diseño. No las cambies ni las "mejores" sin pedirlo explícitamente:

- **Sin backend, sin cuentas, sin sync** — todo vive en IndexedDB del dispositivo.
- **Sin notificaciones push** — el modelo es dashboard activo; las señales suenan con la app abierta.
- **Horas fijas por tarea** ancladas al reloj — no duraciones encadenadas.
- **Público 4–8 años**: iconos grandes y voz son requisito, no decoración. Nada de penalizaciones visuales negativas al niño en el dashboard.
- **Solo español**, pero todos los textos en `src/i18n/es.ts` (i18n-ready, sin strings sueltos en componentes).
- **Estética cartoon viva** (tipo Duolingo/Khan Academy Kids): tokens Tailwind definidos una sola vez.
- **Modo Niño separado del Modo Padre**, con parental gates. El dashboard del niño no expone UI de edición.

## Stack fijo

Vite + React + TypeScript + Tailwind · Zustand (estado) · Dexie (IndexedDB) · vite-plugin-pwa (manifest + SW precache) · Web Speech API (TTS) · Web Audio (jingles CC0 en `/public/audio`) · Screen Wake Lock API.

## Modelo de dominio (convenciones)

- Horas de tarea: **minutos desde medianoche** (enteros). Render local `HH:MM`.
- Estructura de datos y semántica de registro (`on_time|late|missed|skipped`, `untracked`, racha ≥ 80 %): sigue el esquema de la sección 4 del PRD, sin renombrar entidades.
- Persistencia inmediata (≤ 500 ms tras cada edición; sin botón «guardar» global).
- Ventana de gracia de una rutina: 30 min antes de la primera tarea hasta 30 min después de la última.

## Workflow por issue

1. `gh issue view <N> --repo elijahizar/rutimer` — la issue es TU especificación. Cumple **todos** sus criterios de aceptación.
2. Implementa **solo** el scope de la issue. No adelantes features de issues posteriores ni inventes lógica de negocio que no se pidió. Los placeholders deben ser honestos, no fachadas.
3. Verifica en el build de producción (`npm run build && npm run preview`), no solo en dev.
4. Al terminar: commitea y empuja a `main`, marca los checkboxes de la issue y comenta un resumen de qué se hizo + cómo probarlo en ≤ 3 líneas.
5. Si el trabajo introduce o cambia una decisión arquitectónica, escribe un ADR nuevo en `docs/adr/` (o actualiza el estado del existente si es una aclaración). Sigue `docs/adr/README.md`.
6. Si un criterio resulta imposible o ambiguo, **para y pregunta** en lugar de desviarlo.

## Convenciones de código

- Commits pequeños y convencionales, en inglés, directamente en `main`.
- Componentes pequeños y tipados; sin `eval`; CSP estricta.
- Tipados (Pocock): sin `any` nuevo — en boundaries (`page.evaluate`, IndexedDB) usa `unknown` + narrowing; maps literales con `satisfies`; estados nuevos como discriminated unions; switches exhaustivos con check `never`; exports de `src/lib` con return type explícito.
- Lógica de dominio pura en `src/lib` con tests vitest; los componentes renderizan, no calculan.
- Sin CDNs en runtime: todo self-hosted/bundled (la app funciona 100 % offline).
- No modifiques `docs/PRD.md` ni cierres/edites issues que no sean la tuya.

## Definición de listo (todas las issues)

- [ ] Todos los checkboxes de la issue cumplidos y verificados en build de producción.
- [ ] Recarga de página conserva los datos (IndexedDB real, no localStorage).
- [ ] Sin textos sueltos fuera de `src/i18n/es.ts`.
- [ ] Demoable de forma autónoma (la issue dice qué se debe poder ver en < 2 min).
