# ADR 0001 — Base local-first: PWA estática con IndexedDB

- **Estado**: Aceptado
- **Fecha**: 2026-12-08
- **Issues**: #1
- **Decisión reemplaza a**: ninguna
- **Reemplazada por**: ninguna

## Contexto

Rutimer es una PWA de rutinas para niños de 4–8 años que se usa en una tablet o móvil compartido de la casa. El producto exige (PRD §1 y AGENTS.md):

- Funcionar sin backend, sin cuentas y sin sincronización.
- Funcionar **100 % offline** tras la primera carga; no puede depender de CDNs.
- Ser **instalable** en Chrome Android y Safari iPad.
- Conservar los datos entre recargas en el mismo dispositivo.
- Sonar y hablar (jingles + TTS) únicamente con la app abierta.
- Mantener la estética cartoon con tokens definidos una sola vez y todos los textos centralizados.

La issue #1 pidió el bootstrap vertical completo: build → instalación → offline → navegación Padre ↔ Niño, con Zustand y Dexie conectados de punta a punta.

## Decisión

Se adopta una **PWA estática local-first** con las siguientes piezas, todas fijadas para el MVP:

1. **Stack**: Vite 7 + React 19 + TypeScript + Tailwind CSS v4 (`@theme` en CSS).
2. **Estado de UI**: Zustand 5. Stores pequeños y tipados; la UI lee del store, no de la base directamente.
3. **Persistencia**: Dexie 4 sobre IndexedDB, base `rutimer`, tablas `children`, `routines`, `dayLogs`, `settings`. Sin `localStorage` para datos de la app.
4. **Escritura inmediata**: cada edición se persiste al momento (≤ 500 ms); no existe botón global «Guardar». Ejemplo del issue #1: sliders de volumen del Modo Padre.
5. **Offline**: `vite-plugin-pwa` en modo `generateSW` con precache del shell completo (`**/*.{js,css,html,svg,png,woff2}`), `navigateFallback: 'index.html'` y `registerType: 'autoUpdate'`.
6. **Instalación**: manifest en español con `display: standalone`, iconos 192/512 + maskable 512 generados desde `public/icons/icon.svg` con `sharp` (`npm run gen:icons`). Los PNG se commitean.
7. **Seguridad**: CSP estricta inyectada **solo en build de producción** mediante plugin de Vite (`script-src 'self'`, sin CDNs ni `eval`). En dev se omite porque el HMR de Vite requiere inline scripts. El registro del SW se inyecta como archivo (`injectRegister: 'script'`), no como script inline.
8. **i18n**: todos los textos de UI en `src/i18n/es.ts`; los componentes no contienen strings.
9. **Tema**: colores, radios, sombras y animaciones definidos una única vez en el bloque `@theme` de `src/index.css`.
10. **Modelo de dominio**: `src/types.ts` replica la sección 4 del PRD (Child, Routine, RoutineTask, DayLog, Settings). Horas de tarea en minutos desde medianoche.

## Alternativas descartadas

| Alternativa | Por qué se descarta |
|---|---|
| `localStorage` como almacén principal | API síncrona, tamaño limitado, sin índices ni transacciones; no escala a rutinas + registros diarios. |
| Backend ligero + sync | Contradice la decisión de producto «sin backend, sin cuentas, sin sync» y añade coste/privacidad. |
| Framework meta (Next/Remix) con SSR | La app es de un solo dispositivo y offline; el SSR no aporta y complica el precache. |
| Fuentes o iconos desde CDN | Rompe el requisito de funcionar 100 % offline. |
| `injectManifest` con SW propio | El MVP no necesita lógica de SW a medida; `generateSW` cubre precache + fallback con menos superficie de error. |
| Script inline para registrar el SW | Incompatible con `script-src 'self'` sin `'unsafe-inline'`. |
| Iconos como SVG único | iOS/Safari no usa SVG para `apple-touch-icon` ni maskable; hacen falta PNG rasterizados. |

## Consecuencias

### Positivas

- La app arranca y funciona sin red tras la primera visita; encaja con el uso doméstico en tablet.
- No hay servidor, cuentas ni coste operativo; los datos no salen del dispositivo.
- El precache + `autoUpdate` evita que el usuario tenga que gestionar versiones.
- La CSP estricta y la ausencia de CDNs reducen superficie de ataque y garantizan el offline.
- La separación Zustand (UI) / Dexie (datos) permite testear stores y persistencia por separado.

### Costes y riesgos

- **Actualizaciones**: con `autoUpdate`, una nueva versión puede activarse en la siguiente carga; hay que subir versión del build para invalidar precache.
- **Migraciones**: cualquier cambio de esquema Dexie requiere nueva `version()` y migración explícita; no hay backend que normalice datos.
- **CSP**: dependencias futuras que usen `eval`, workers inline o `data:` scripts fallarán en producción aunque funcionen en dev. Es intencional.
- **Almacenamiento**: borrar datos del navegador o del sitio elimina las rutinas; no hay copia de seguridad remota (fuera del scope del MVP).
- **Instalación en iOS**: Safari no ofrece el mismo prompt de instalación que Chrome; la verificación real requiere dispositivo o Safari.
- **Lighthouse**: la categoría PWA solo existe hasta Lighthouse 11; con 12+ hay que usar `lighthouse@11` para medirla.

## Verificación

En el build de producción (`npm run build && npm run preview`) con Chrome headless real:

- 14/14 checks funcionales: manifest válido, SW controlando, offline tras primera carga, persistencia en IndexedDB a través de recarga, navegación Padre ↔ Niño sin recarga, sin `localStorage`, sin errores de consola ni violaciones CSP, tokens presentes en el CSS compilado.
- Lighthouse 11: Performance 99 · PWA 100 · Best Practices 100 · Accessibility 94.

## Mantenimiento de esta decisión

- Si se cambia cualquiera de los puntos de la sección **Decisión** (stack, persistencia, estrategia offline, CSP, i18n o tokens), **no se edita este ADR para reescribir la historia**: se crea un ADR nuevo que lo reemplace y se actualiza la cabecera (`Reemplazada por`).
- Si el cambio es una aclaración menor (p. ej. una versión concreta), se actualiza este ADR y se anota en el historial de abajo.
- Nuevas decisiones arquitectónicas relevantes (p. ej. cómo se implementa el dashboard activo, Wake Lock o TTS) reciben su propio ADR numerado.

## Historial

| Fecha | Cambio |
|---|---|
| 2026-12-08 | Creación tras completar la issue #1. |
