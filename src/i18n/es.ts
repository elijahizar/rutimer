import type { AvatarId } from '../data/avatars'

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

  bootLoading: 'Preparando tu rutina…',
  bootError: 'No se pudo abrir Rutimer.',
  retry: 'Reintentar',

  onboardingTitle: '¡Bienvenidos a Rutimer!',
  onboardingIntro:
    'Un par de pasos y la tablet estará lista para la rutina de tu peque.',
  onboardingStepPin: 'Paso 1 de 2',
  onboardingPinTitle: 'Protege el Modo Padre',
  onboardingPinIntro:
    'Elige un PIN de 4 dígitos. Lo pediremos para editar rutinas y cambiar ajustes.',
  pinLabel: 'PIN',
  pinConfirmLabel: 'Repite el PIN',
  pinHelp: 'Solo números, 4 dígitos.',
  pinErrorLength: 'El PIN debe tener 4 dígitos.',
  pinErrorMismatch: 'Los dos PIN no coinciden.',
  onboardingContinue: 'Continuar',
  onboardingStepChild: 'Paso 2 de 2',
  onboardingChildTitle: '¿Quién va a usar Rutimer?',
  onboardingChildIntro: 'Escribe su nombre y elige el avatar que más le guste.',
  childNameLabel: 'Nombre del niño',
  childNamePlaceholder: 'Por ejemplo, Mateo',
  childNameError: 'Escribe un nombre para continuar.',
  avatarPickerLabel: 'Elige un avatar',
  onboardingBack: 'Atrás',
  onboardingStart: '¡Empezar!',
  onboardingSaving: 'Guardando…',
  onboardingError: 'No se pudo guardar. Inténtalo de nuevo.',
  onboardingSecurityNote:
    'El PIN se guarda protegido en este dispositivo. No se envía a ningún sitio.',

  avatarNames: {
    sol: 'Sol',
    menta: 'Menta',
    coral: 'Coral',
    cielo: 'Cielo',
    uva: 'Uva',
    limon: 'Limón',
    nube: 'Nube',
    bosque: 'Bosque',
    fresa: 'Fresa',
    luna: 'Luna',
    kiwi: 'Kiwi',
    chispa: 'Chispa',
  } satisfies Record<AvatarId, string>,

  parentGateTitle: 'Modo Padre',
  parentGateIntro: 'Introduce el PIN para configurar Rutimer.',
  parentGatePinLabel: 'PIN del padre',
  parentGateSubmit: 'Entrar',
  parentGateVerifying: 'Comprobando…',
  parentGateError: 'PIN incorrecto. Inténtalo de nuevo.',
  parentGateCancel: 'Volver al Modo Niño',

  parentTitle: 'Modo Padre',
  parentIntro:
    'Aquí configurarás niños, rutinas, horas y premios. Todavía en construcción: llegará en las próximas entregas.',
  parentProfileTitle: 'Perfil del niño',
  parentProfileHint:
    'Este perfil ya está guardado en el dispositivo. Podrás editarlo en la siguiente entrega.',
  audioCardTitle: 'Audio',
  volumeSfxLabel: 'Volumen de jingles',
  volumeVoiceLabel: 'Volumen de voz',
  saved: 'Guardado en el dispositivo',
  loadError: 'No se pudieron cargar los ajustes. Recarga la página para reintentar.',

  childTitle: 'Modo Niño',
  childIntro:
    'Aquí verás tu rutina con tareas, cuenta atrás y estrellas. Todavía en construcción: llegará en las próximas entregas.',
  childHello: (name: string) => `¡Hola, ${name}!`,
  childSoon: '¡Las estrellas están de camino!',
} as const

export type Texts = typeof es
export type TextKey = keyof Texts
