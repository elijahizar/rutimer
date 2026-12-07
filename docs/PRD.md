# PRD — Rutimer

**Rutinas diarias para niños, con reloj, voz y estrellas**

- Versión: 1.0 (borrador para MVP)
- Fecha: 2026-12-08
- Estado: listo para implementación
- Repo: `/home/elijah/Documents/Projects/rutimer`

---

## 1. Executive Summary

### Problem Statement

Las mañanas (y las noches) con niños de 4–8 años son un campo de batalla de repetición: hay que recordarles constantemente qué toca, cuánto tiempo les queda y qué viene después. Los padres terminan siendo el "timer humano" de la casa, y los niños no desarrollan autonomía sobre su propia rutina.

### Proposed Solution

Rutimer es una PWA local-first que convierte una tablet o móvil compartido de la casa en un **reloj de rutina vivo**: durante la rutina, la pantalla muestra la tarea actual del niño con cuenta atrás, iconos grandes, jingles y voz (TTS) que anuncia cada cambio. El niño marca «¡Hecho!» y gana estrellas; el padre configura rutinas con horas fijas y revisa el registro semanal. Sin cuentas, sin servidor, sin notificaciones push.

### Success Criteria

| KPI | Meta | Medición |
|-----|------|----------|
| Tiempo de primera rutina activa | ≤ 10 min desde la primera apertura | Prueba con la familia real (onboarding con plantilla) |
| Precisión del reloj del dashboard | Tarea mostrada y señales disparadas con ±1 s respecto al reloj del sistema | Verificación manual contra reloj de referencia |
| Latencia de aviso de voz | TTS pronuncia el nombre de la tarea ≤ 2 s tras el disparo | Inspección en devtools + escucha |
| Calidad PWA | Lighthouse Performance ≥ 90 y PWA installable (manifest + SW) en Chrome Android y Safari iPad | Lighthouse CI en build |
| Eficacia real (post-hoc, 2 semanas) | ≥ 70 % de tareas marcadas "a tiempo" y racha semanal visible usada ≥ 5 días/semana | Log interno de la app |

---

## 2. User Experience & Functionality

### User Personas

**Elena — la madre (38)**
- Configura y edita rutinas; es la "propietaria" del dispositivo compartido.
- Quiere dejar de repetir cada instrucción y ver qué tareas se retrasan siempre.
- Tecnofobia baja: usa WhatsApp y el calendario del cole; no quiere registros ni configuraciones oscuras.

**Mateo — el niño (6)**
- No lee con soltura; depende de iconos grandes y de la voz.
- Quiene sentir que "lo logró": pulsar «¡Hecho!» y ver estrellas.
- Dedos curiosos: explorará toda la pantalla y probará salir de la app.

**Contexto de uso**: una tablet Android/iPad en la cocina o pasillo, conectada al cargador, con Rutimer abierto en modo niño durante las ventanas de rutina (típicamente 7:00–8:00 y 19:30–21:00).

### User Stories y Criterios de Aceptación

#### Configuración (modo padre)

**US-1 — Onboarding con plantilla.**
Como Elena, quiero partir de una plantilla («Mañana colegio», «Rutina de noche») y solo ajustar horas, para tener la rutina activa en minutos.

Criterios de aceptación:
- Primera apertura: pedir PIN de padre (4 dígitos, confirmado 2 veces) y crear el primer perfil de niño (nombre + avatar de una biblioteca de 12).
- Ofrecer 2 plantillas de rutina completa + biblioteca de ≥ 25 tareas típicas con icono, nombre y duración sugerida (ej. despertarse, vestirse, desayunar, dientes, zapatos, mochila, salir; deberes, pijama, cuento, apagar luz).
- Cada plantilla trae horas por defecto coherentes (7:00–8:00); el padre puede editar hora de inicio de cada tarea con un time-picker táctil (pasos de 5 min).
- Al guardar, la rutina queda asignada a días de la semana seleccionables (chips L M X J V S D).
- Tarea personalizada: crear desde cero con nombre libre + icono de la biblioteca + hora.

**US-2 — Edición segura de rutinas.**
Como Elena, quiero añadir/quitar/reordenar tareas y cambiar horas sin que el niño pueda hacerlo.

Criterios de aceptación:
- Toda la edición vive detrás del parental gate (PIN o cuenta-multiplicación configurable).
- El editor valida solapamiento: si la hora de una tarea queda dentro del rango de la anterior, mostrar aviso (no bloquear).
- Si dos rutinas del mismo niño se solapan en horario, mostrar aviso de conflicto en el listado; en ejecución se prioriza la rutina que empezó primero y el dashboard ofrece un selector si ambas están activas.
- Cambios persistidos en IndexedDB ≤ 500 ms tras cada edición (sin botón "guardar" global).

**US-3 — Excepciones del día.**
Como Elena, quiero pausar la rutina, saltar una tarea o desactivar la rutina completa hoy (enfermedad, feriado), sin borrar nada.

Criterios de aceptación:
- Botón «Pausa» en el dashboard (suspende el reloj y las señales; reanudar restaura el estado).
- «Saltar tarea» disponible desde un menú de padre (con gate rápido); la tarea se registra como `skipped`, sin estrella ni penalización de racha.
- Toggle «Desactivar hoy» por rutina en modo padre; ese día la rutina no auto-arranca ni cuenta para la racha.

**US-4 — Meta semanal del padre.**
Como Elena, quiero definir un premio por meta ("20 estrellas = parque"), para que la motivación tenga un propósito.

Criterios de aceptación:
- Por niño: meta de estrellas configurable (0 = desactivado) y texto libre del premio (≤ 60 caracteres).
- El dashboard del niño muestra progreso hacia la meta y celebración especial al alcanzarla (jingle + confeti + texto del premio).
- Contador de estrellas semanal: reinicia cada lunes 00:00; racha = días con rutina completada (≥ 80 % de tareas a tiempo, redondeando hacia arriba) en días en que la rutina estaba activa.

#### Ejecución (modo niño)

**US-5 — Reloj de rutina vivo.**
Como Mateo, cuando llegue la hora de mi rutina, quiero ver y oír qué tarea me toca, sin saber leer.

Criterios de aceptación:
- Auto-arranque: con el modo niño abierto, la rutina del día arranca sola a la hora de su primera tarea (ventana de gracia: la rutina es "del día" desde 30 min antes de su primera tarea hasta 30 min después de la última).
- Catch-up: si la app se abre con la rutina avanzada, el dashboard salta directamente a la tarea en curso; las tareas pasadas quedan sin marcar (registrar `missed` solo las que estaban en la rutina de hoy y su hora ya terminó al momento del catch-up... ver nota de registro en US-8).
- Pantalla del dashboard: avatar del niño, tarea actual con icono ≥ 40 % del ancho de pantalla, hora de inicio y fin, barra de progreso circular con cuenta atrás (formato mm:ss, actualización 1 Hz).
- Señales: al iniciar tarea → animación de transición + jingle + TTS con el nombre de la tarea («¡Hora de vestirse!»). Pre-aviso configurable global (por defecto 5 y 1 min antes del fin) → sonido corto + animación de aviso. Fin del tiempo → sonido de cambio + transición a la siguiente tarea.
- Toda la señal usa volúmenes separados configurables en modo padre (jingle vs voz) y respeta el estado de silencio del dispositivo (si el OS está silenciado, no reproducir y resaltar la animación).
- Screen Wake Lock activo mientras haya una tarea en curso; si el Wake Lock falla (API no soportada), mostrar instrucción fija en pantalla de configuración: «Mantén la pantalla activa ≥ 10 min en los ajustes del dispositivo».

**US-6 — Marcar tarea hecha.**
Como Mateo, quiero pulsar un botón enorme «¡Hecho!» al terminar, para sentir que lo logré.

Criterios de aceptación:
- Botón ≥ 25 % del área visible de la pantalla; respuesta táctil (vibración si está disponible) + micro-celebración (estrella vuela al contador).
- Marcar a tiempo (antes del fin de la ventana) = ⭐; marcar tarde (dentro de la siguiente tarea, dentro de su ventana) = ✓ tarde sin estrella; la tarea anterior sigue aceptando «Hecho» hasta el fin de la ventana de la siguiente.
- El reloj nunca se detiene por marcar: la siguiente tarea empieza a su hora fija.
- Si no se marca y su ventana termina, la tarea queda `missed` en el log; ninguna penalización visual negativa al niño en el dashboard (solo avance neutro).

**US-7 — Alternar entre niños.**
Como Mateo, quiero que mi rutina se distinga de la de mi hermana.

Criterios de aceptación:
- Si solo un niño tiene rutina activa en la ventana actual, su dashboard se muestra directo.
- Si varios, el dashboard muestra un selector de perfiles (avatares grandes) y recuerda el último activo durante la ventana actual.
- Toda la sesión de modo niño (rutina en curso, pausas, selecciones) es por niño y se restaura al reabrir la app durante la misma ventana.

**US-8 — Historial y racha.**
Como Elena, quiero ver el registro de hoy y el resumen de la semana, para detectar qué se retrasa siempre.

Criterios de aceptación:
- Registro diario por niño: cada tarea con ✓ a tiempo / ✓ tarde / ✗ no hecha / ⤼ saltada, con hora real de marcado.
- El catch-up no penaliza: tareas cuya ventana pasó antes de que la app se abriera se registran como `missed` pero marcadas con la etiqueta "sin seguimiento" en el log del padre (distinguible de un fallo real).
- Resumen semanal: total de estrellas, racha actual, mejor racha y desglose por tarea (✓/✗ por día en una grilla día × tarea).
- Los registros viven en IndexedDB y se conservan mínimo 90 días; purga automática de > 180 días.

### Non-Goals (NO construimos en el MVP)

- **Notificaciones push / alarmas en segundo plano** — el modelo es dashboard activo.
- **Backend, cuentas, sync multi-dispositivo** — 100 % local.
- **Apps nativas** (stores) — solo PWA.
- **Voz grabada por el padre** — fase 2.
- **Fotos personalizadas por tarea** — fase 2.
- **Mascota evolutiva / economía de premios** — estrellas + racha + meta, nada más.
- **Bloqueo total del dispositivo (kiosk OS-level)** — imposible en PWA; solo modo niño + parental gate.
- **Multiidioma** — español único, arquitectura i18n-ready.
- **Estadísticas avanzadas** (tendencias, gráficas) — log + resumen semanal.
- **Modo de pago / pricing / analítica** — producto familiar.

---

## 3. Requisitos del subsistema de voz y audio

*(No hay componentes de IA generativa; este apartado cubre el único subsistema con calidad variable de plataforma: TTS.)*

### Requisitos

- Motor: **Web Speech API** (`speechSynthesis`), sin dependencias externas ni coste.
- Voces: filtrar voces `es-ES` y `es-MX` disponibles en el dispositivo; selección por defecto la primera `es-*` con `localService: true`. Selector de voz en modo padre con botón «Probar».
- Frases: plantillas centralizadas, ej. `¡Hora de {tarea}!`, `Quedan {min} minutos para terminar`, `¡Muy bien, {nombre}!`.
- Degradación elegante: si no hay voz `es-*` en el dispositivo, o `speechSynthesis` no habla (algunos iOS PWA), el jingle y la animación cumplen la función; el modo padre muestra un aviso claro con instrucción de instalar voces.
- Jingles: biblioteca de 6–8 señales cortas (inicio, pre-aviso, cambio, celebración, meta cumplida) en formato OGG/MP3, licencia **CC0** (fuentes: Pixabay Audio, Freesound CC0). Bundled en la app (sin red).

### Estrategia de evaluación

- Prueba manual por plataforma (Chrome/Android, Safari/iPadOS en modo standalone): cada señal audible ≤ 2 s tras disparo.
- Checklist de aceptación de audio firmado antes del cierre del MVP: las 5 señales suenan en las 2 plataformas objetivo.
- Racha de TTS: probar diálogos con nombres de tareas de 1, 3 y 5 palabras.

---

## 4. Technical Specifications

### Architecture Overview

```
┌────────────────────────────── PWA (React + Vite + Tailwind) ──────────────────────────────┐
│                                                                                             │
│  Modo Padre                          Modo Niño (dashboard)                                  │
│  ├─ Onboarding/plantillas            ├─ ExecutionEngine (loop 1 Hz)                       │
│  ├─ Editor de rutinas/tareas         ├─ Señales: Web Audio (jingles) + TTS + animación   │
│  ├─ Perfiles y meta semanal          ├─ Botón «¡Hecho!» → registro + estrellas              │
│  └─ Log semanal / ajustes            └─ Selector de perfiles / pausa                        │
│           │                                                                                   │
│           └──────────────► Zustand (estado) ◄── Wake Lock API (pantalla activa)              │
│                       │                                                                       │
│                       └──► Dexie (IndexedDB): perfiles, rutinas, logs, settings               │
│                                                                                             │
│  Service Worker: precache del app shell + assets de audio (offline total, sin red)           │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

- **ExecutionEngine**: hook central con `setInterval` de 1 s sincronizado a `Date.now()`; computa rutina activa (día de semana + ventana), tarea en curso, y dispara eventos en los timestamps exactos de: inicio de tarea, pre-avisos (5/1 min antes del fin), fin de ventana. Estado serializable para catch-up y restauración (se persiste el timestamp de inicio de cada tarea del día).
- **Señales**: cola de reproducción (nunca solapar: jingle → voz, secuencial). Web Audio para latencia baja; `speechSynthesis` para voz.
- **Parental gate**: PIN de 4 dígitos con hash SHA-256 (`crypto.subtle`) en IndexedDB; alternativa "multiplicación" para gate rápido en ejecución. Gate rápido (multiplicación) suficiente para pausa/saltar; PIN completo para edición.

### Modelo de datos (IndexedDB via Dexie)

```ts
Child    { id, name, avatarId, weeklyGoalStars, goalRewardText, ttsVoiceId? }
Routine  { id, childId, name, iconId, days[0..6], disabledDates["YYYY-MM-DD"],
           tasks: [{ id, name, iconId, startMinutes /* minutos desde 00:00 */,
                     soundPresetId?, useTTS: bool }] }
DayLog   { id: `${childId}:${date}`, childId, date, routineId,
           entries: [{ taskId, status: "on_time"|"late"|"missed"|"skipped",
                      markedAt?: epoch, untracked: bool /* catch-up */,
                      starsAwarded: 0|1 }],
           session: { startedAt, pausedAt?, resumedAt? } }
Settings { pinHash?, ttsVoiceId, volumes { sfx, voice }, warningsMin: [5,1],
           parentGateMode: "pin"|"math", lastChildId? }
```

- Horas como **minutos desde medianoche** (evita problemas de zona/parseo; render `HH:MM` local).
- Semana estelar: función pura que agrega `DayLog` de lunes a domingo.

### Integration Points

| Integración | Uso | Notas |
|---|---|---|
| Web Speech API (`speechSynthesis`) | Voz de tareas y celebraciones | Solo local; seleccionar voz `es-*` |
| Web Audio API | Jingles bundled | Archivos CC0 en `/public/audio` |
| Screen Wake Lock API | Pantalla activa durante tarea | iOS ≥ 16.4 en standalone; fallback: instrucción al usuario |
| Vibration API | Feedback del botón «¡Hecho!» | Opcional, `navigator.vibrate(50)` |
| Vite PWA plugin | Manifest + Service Worker | Instalable en pantalla de inicio; precache total |

Sin APIs de red, sin backend, sin auth externa.

### Security & Privacy

- **Datos 100 % locales**: nada sale del dispositivo. Por diseño, compatible con el espíritu de COPPA/legislación infantil: no hay recopilación, no hay tracking, no hay cuentas.
- PIN del padre hasheado (SHA-256 + salt aleatorio); el gate protege edición y acciones de ejecución (pausa/saltar/desactivar), no pretende ser un candado forense — es un disuasorio para niños de 4–8.
- Sin `eval`, sin CDN en runtime (todo self-hosted), CSP estricta en el SW.
- Riesgo asumido y documentado: borrar datos del navegador borra las rutinas. Mitigación completa (export/import) en v1.1.

### Convenciones

- Idioma: UI en español; todos los textos en un único módulo `i18n/es.ts` (clave → string) para habilitar idiomas futuros sin refactor.
- Estética: cartoon vivo y amable (colores saturados, formas redondas, mascota en onboarding); Tailwind con paleta y tokens de animación definidos una vez.
- Iconos de tareas: biblioteca interna SVG (≥ 25 tareas + 12 avatares), estilo uniforme; ningún emoji del sistema como icono primario.

---

## 5. Risks & Roadmap

### Phased Rollout

**v1.0 — MVP (todo lo especificado arriba)**
1. Onboarding: PIN + primer niño + plantilla «Mañana colegio».
2. Modo padre: CRUD de niños/rutinas/tareas, días, meta semanal, ajustes de audio/voz.
3. ExecutionEngine: auto-arranque, catch-up, señales (jingle+TTS+animación), pausa, saltar, desactivar hoy.
4. Modo niño: dashboard, «¡Hecho!», estrellas, selector de perfiles, parental gates.
5. Log diario + resumen semanal.
6. PWA: manifest, SW precache, Wake Lock, prueba en Android tablet + iPad real.

**v1.1 — Respaldo y personalización**
- Exportar/importar backup (archivo JSON con contraseña opcional).
- Voz grabada por el padre por tarea (MediaRecorder, almacenada en IndexedDB como blob).
- Tema oscuro para rutinas nocturnas (menos luz azul antes de dormir).

**v2.0 — Escalado (solo si se valida en familia y se decide lanzar)**
- Fotos personalizadas por tarea (foto del zapatero real, del cepillo real).
- Temas visuales por niño (espacio, selva, océano).
- i18n (inglés), TFM de lanzamiento (landing, política de privacidad).
- Explorar respaldo de notificación local (si el dashboard está cerrado) y multi-dispositivo con backend — solo si el uso real lo exige.

### Technical Risks

| Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|
| Pantalla se apaga a mitad de rutina (Wake Lock falla/no soportado) | Media | Alto: se detiene el motor y el audio | Wake Lock + re-adquisición en `visibilitychange`; instrucción de "pantalla activa" en ajustes; probar en el dispositivo real desde el día 1 |
| TTS sin voz `es-*` o bloqueado en iOS PWA | Media | Medio: se pierde la voz | Detección + aviso en ajustes con instrucciones; degradación a jingle+animación funcional |
| IndexedDB borrado por el OS/usuario (limpieza de datos) | Baja | Alto: rutinas perdidas | Documentado; export/import en v1.1 |
| Latencia/jitter de señales si la pestaña pierde foco (throttling de timers) | Media | Medio: señales tarde | Verificar `visibilitychange` + recalculo de catch-up en cada tick (el motor se ancla a `Date.now()`, no a contadores) |
| Calidad variable de voces TTS por dispositivo (robóticas) | Alta | Bajo/Medio | Selector con «Probar»; jingles como identidad sonora principal |
| Uso real: nadie abre la app a las 7:00 | Media | Alto: producto sin uso | La tablet vive en la zona común con Rutimer como pantalla de inicio (instalación PWA); racha y auto-arranque reducen fricción; validar 2 semanas antes de añadir features |

---

## Decisiones cerradas (registro del grill)

1. Un solo dispositivo compartido (sin sync) · 2. Dashboard activo, sin push · 3. PWA · 4. Local sin backend · 5. Múltiples perfiles de niños · 6. Horas fijas por tarea · 7. Múltiples rutinas con días asignados · 8. El niño marca «¡Hecho!» · 9. Jingle + TTS + biblioteca de sonidos · 10. Estrellas + racha + meta del padre · 11. Modo niño + parental gate + Wake Lock · 12. Auto-arranque + catch-up + pausa · 13. Log diario + resumen semanal · 14. Plantillas + biblioteca de tareas · 15. React + Vite + Tailwind · 16. Público 4–8 años · 17. Solo español (i18n-ready) · 18. Familia primero, lanzar después · 19. Estética cartoon viva.
