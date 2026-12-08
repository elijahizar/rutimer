# ADR 0002 — Onboarding, PIN del padre y gate de sesión

- **Estado**: Aceptado
- **Fecha**: 2026-12-08
- **Issues**: #2
- **Reemplaza a**: ninguna
- **Reemplazada por**: ninguna

## Contexto

La issue #2 introduce la primera configuración de Rutimer: el padre define un
PIN de 4 dígitos y crea el primer perfil de niño (nombre + avatar). El PRD y
`AGENTS.md` fijan tres restricciones que condicionan la implementación:

- Los datos viven en IndexedDB (Dexie) y no hay botón global de «guardar».
- El Modo Niño no puede exponer UI de edición, así que el Modo Padre tiene que
  quedar detrás de un gate en cuanto exista configuración.
- El dispositivo es compartido con niños de 4–8 años, pero el gate es un
  disuasorio doméstico, no un candado forense. Aun así, el PIN en claro no debe
  persistir nunca.

Además, la issue #1 ya persistía una fila de `settings` con los valores por
defecto, así que «¿hay configuración?» no puede resolverse con «¿existe la fila?».

## Decisión

1. **Detección de onboarding por configuración completa**, no por fila suelta.
   La app muestra el onboarding si no existe `settings.pinHash` +
   `settings.pinSalt` y al menos un perfil en `children`. `getSettings()` ya no
   crea la fila por defecto: la primera fila solo se escribe al terminar el
   onboarding, lo que mantiene compatible cualquier instalación previa del issue
   #1 (conserva sus volúmenes).
2. **Escritura atómica inicial**: `createInitialFamily()` escribe `settings` y
   el primer `children` en una sola transacción Dexie, y fija
   `settings.lastChildId` al perfil creado. Evita estados a medias si el
   navegador corta a mitad de guardado.
3. **PIN hasheado, nunca en claro**: `Settings` añade `pinSalt` (16 bytes
   aleatorios en hex) junto al `pinHash` existente. El hash es SHA-256 sobre
   `${salt}:${pin}` con `crypto.subtle`. El PIN solo existe en el estado efímero
   de la UI y se descarta al guardar.
4. **Gate de sesión, no persistente**: entrar al Modo Padre pide el PIN. Al
   volver al Modo Niño el desbloqueo se pierde (`selectMode('child')` bloquea
   otra vez) y una recarga arranca siempre en Modo Niño con el gate cerrado. El
   único caso en el que el Modo Padre queda abierto sin volver a pedir el PIN es
   la propia finalización del onboarding, para que el padre pueda seguir
   configurando en el mismo momento.
5. **App dashboard-first**: con configuración completa, la app arranca en Modo
   Niño. El producto es una tablet compartida que vive en modo niño durante las
   ventanas de rutina; el Modo Padre es la excepción protegida.
6. **Avatares propios**: los 12 avatares son SVG inline dibujados en el repo
   (`src/data/avatars.ts` + `src/components/Avatar.tsx`), con IDs estables que se
   guardan en `Child.avatarId`. Reutilizan los tokens de color del tema; los
   nombres visibles viven en `src/i18n/es.ts`.

## Alternativas descartadas

| Alternativa | Por qué se descarta |
|---|---|
| Guardar el PIN en claro (o en `localStorage`) | Incompatible con el PRD y conIndexedDB como único almacén; dejaría el PIN legible en devtools. |
| `pinHash` con el salt embebido (`salt:hash`) | Funciona, pero obliga a parsear una cadena en cada verificación y mezcla dos responsabilidades en un solo campo. `pinSalt` como campo propio es explícito y no cambia índices. |
| PBKDF2/bcrypt en vez de SHA-256 | Más robusto ante fuerza bruta, pero el PIN tiene 4 dígitos y el modelo de amenaza es un niño de 6 años, no un atacante remoto. El PRD fija SHA-256 + salt. |
| Desbloqueo persistente («una vez al día») | Cómodo para el padre, pero contradice la issue: «Entrar al Modo Padre pide el PIN». El coste real es escribir 4 dígitos. |
| Arrancar siempre en Modo Padre tras recargar | Invierte el uso esperado de la tablet compartida y obliga al niño a pasar por un gate para llegar a su dashboard. |
| Avatares con emoji o imágenes externas | `AGENTS.md` prohíbe emoji del sistema como icono primario y cualquier CDN; rompería el offline y la estética uniforme. |

## Consecuencias

### Positivas

- Una instalación nueva siempre pasa por el onboarding; una instalación con
  perfil y PIN nunca lo vuelve a ver.
- El PIN nunca aparece en IndexedDB ni en backups de datos del navegador.
- El Modo Niño no expone ninguna UI de edición ni de configuración.
- La recarga restaura el perfil (nombre + avatar) sin tocar el gate.
- Los 12 avatares no añaden assets de red y mantienen el estilo cartoon.

### Costes y riesgos

- El gate es un disuasorio, no cifrado: cualquiera con acceso a devtools puede
  leer `pinHash` + `pinSalt`. Asumido por el PRD y documentado aquí.
- `pinSalt` es un campo nuevo en `Settings`; no requiere migración de Dexie
  (no cambia índices), pero cualquier código futuro que asuma que `pinHash`
  contiene todo el material de verificación debe leer también `pinSalt`.
- El padre tiene que volver a escribir el PIN cada vez que entra al Modo Padre
  tras pasar por el Modo Niño. Intencionado: preferimos el criterio explícito de
  la issue a la conveniencia.
- Arrancar en Modo Niño hace que el padre note el gate en cada recarga. Es el
  comportamiento acordado con el producto, no un bug.

## Verificación

Cubierto por la suite E2E (`tests/e2e/onboarding.spec.ts`, Playwright contra el
build de producción con `vite preview`):

- Instalación nueva muestra onboarding y oculta la navegación.
- PIN distinto en confirmación no avanza.
- `IndexedDB` guarda `pinSalt` (32 hex) y `pinHash` (64 hex) igual a
  `SHA-256("${salt}:${pin}")`, y el perfil persiste tras recargar.
- Modo Padre pide PIN, rechaza un PIN incorrecto, acepta el correcto y se
  bloquea otra vez al volver al Modo Niño.

## Historial

| Fecha | Cambio |
|---|---|
| 2026-12-08 | Creación tras completar la issue #2. |
