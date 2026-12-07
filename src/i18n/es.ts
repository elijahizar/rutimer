/**
 * Todo el texto de UI de Rutimer vive aquí (i18n-ready).
 * Ningún componente debe contener strings sueltos.
 */
export const es = {
  appName: 'Rutimer',
  tagline: 'Rutinas con reloj, voz y estrellas',
  manifestDescription:
    'Rutinas diarias para niños de 4 a 8 años: reloj de rutina vivo con voz, jingles y estrellas. Funciona sin internet.',

  navModes: 'Cambio de modo',
  modeParent: 'Modo Padre',
  modeChild: 'Modo Niño',

  parentTitle: 'Modo Padre',
  parentIntro:
    'Aquí configurarás niños, rutinas, horas y premios. Todavía en construcción: llegará en las próximas entregas.',
  audioCardTitle: 'Audio',
  volumeSfxLabel: 'Volumen de jingles',
  volumeVoiceLabel: 'Volumen de voz',
  saved: 'Guardado en el dispositivo',
  loadError: 'No se pudieron cargar los ajustes. Recarga la página para reintentar.',

  childTitle: 'Modo Niño',
  childIntro:
    'Aquí verás tu rutina con tareas, cuenta atrás y estrellas. Todavía en construcción: llegará en las próximas entregas.',
  childSoon: '¡Las estrellas están de camino!',
} as const

export type Texts = typeof es
export type TextKey = keyof Texts
