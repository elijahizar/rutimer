# Rutimer

PWA local-first de rutinas diarias para niños de 4–8 años: el padre configura rutinas con horas fijas y el niño las sigue en un dashboard activo con cuenta atrás, iconos grandes, jingles, voz (TTS) y estrellas.

Sin backend, sin cuentas, sin sync: todos los datos viven en IndexedDB del dispositivo.

- **Fuente de verdad**: [`docs/PRD.md`](docs/PRD.md)
- **Decisiones de arquitectura**: [`docs/adr/`](docs/adr/README.md)
- **Instrucciones para agentes**: [`AGENTS.md`](AGENTS.md)

## Requisitos

- Node.js ≥ 20 (probado con 24)
- npm ≥ 10

## Instalación

```bash
npm install
```

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo con HMR (el Service Worker no se registra en dev) |
| `npm run build` | Typecheck (`tsc`) + build de producción en `dist/` (manifest + SW) |
| `npm run preview` | Sirve `dist/` en `http://localhost:4173` para probar la PWA real |
| `npm run test:e2e` | Build de producción + suite E2E (Playwright, Chromium) |
| `npm run gen:icons` | Regenera los PNG de iconos desde `public/icons/icon.svg` |

## Probar la PWA

1. `npm run build && npm run preview`
2. Abre `http://localhost:4173`.
3. **Instalable**: en Chrome, icono de instalar en la barra de URL (o DevTools → Application → Manifest).
4. **Offline**: DevTools → Network → *Offline* → recarga. La app debe seguir funcionando (precache del shell completo).
5. **Persistencia**: cambia un volumen en Modo Padre → recarga → el valor se conserva (IndexedDB, no localStorage).

### E2E

```bash
npm run test:e2e
```

Playwright levanta el build de producción con `vite preview` y abre un
contexto nuevo por test, así que cada prueba empieza con IndexedDB limpia.
Cubre el onboarding, la persistencia del perfil, el PIN hasheado y el
parental gate (`onboarding.spec.ts`), además de la plantilla «Mañana
colegio»: rutina activa con 8 tareas, biblioteca ≥ 25 tareas, edición de
días/horas con persistencia tras recargar y no duplicar plantillas
(`routine-template.spec.ts`).

### Lighthouse

```bash
npx lighthouse http://localhost:4173 --view
```

> Nota: Lighthouse 12+ eliminó la categoría *PWA*. Para medirla usa `lighthouse@11`.

## Estructura

```
src/
├── App.tsx              # Shell: boot, onboarding y navegación Modo Padre ↔ Modo Niño
├── components/          # Onboarding, ParentGate, ParentMode, ChildMode, avatares…
├── data/avatars.ts      # Biblioteca de 12 avatares SVG propios (IDs estables)
├── data/tasks.ts        # Biblioteca de 28 tareas (icono + duración sugerida)
├── data/templates.ts    # Plantilla «Mañana colegio» (07:00–08:00, L–V)
├── db/database.ts        # Dexie: children, routines, dayLogs, settings
├── lib/pin.ts           # SHA-256 + salt (crypto.subtle) para el PIN del padre
├── stores/app.ts         # Zustand: ajustes, perfiles, rutinas y sesión del gate
├── i18n/es.ts           # TODOS los textos de UI (única fuente)
├── types.ts             # Modelo de dominio (PRD §4)
└── index.css            # Tailwind + tokens del tema cartoon (@theme)
tests/e2e/               # Playwright: onboarding, plantilla de rutina y persistencia
public/icons/            # icon.svg + PNG 192/512/maskable
scripts/gen-icons.mjs    # Rasteriza los iconos con sharp
playwright.config.ts     # E2E contra el build de producción (vite preview)
vite.config.ts           # PWA (manifest + precache) y CSP estricta en build
```

## Convenciones

- Todo texto de UI va en `src/i18n/es.ts`; ningún string suelto en componentes.
- Colores, radios, sombras y animaciones se definen una sola vez en el bloque `@theme` de `src/index.css`.
- Sin CDNs ni dependencias de red en runtime: la app es 100 % offline.
- La CSP estricta se inyecta solo en el build de producción; en dev se permite lo necesario para el HMR.
- No se usa `localStorage` para datos de la app; la persistencia es IndexedDB vía Dexie.
