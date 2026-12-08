import type { AvatarId } from '../data/avatars'
import type { TaskLibraryId } from '../data/tasks'
import type { TemplateId } from '../data/templates'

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
    'Aquí configurarás niños, rutinas, horas y premios. Las rutinas ya se pueden crear con plantillas; el resto llegará en próximas entregas.',
  parentProfileTitle: 'Perfil del niño',
  parentProfileHint:
    'Este perfil ya está guardado en el dispositivo. Podrás editarlo en la siguiente entrega.',
  audioCardTitle: 'Audio',
  volumeSfxLabel: 'Volumen de jingles',
  volumeVoiceLabel: 'Volumen de voz',
  saved: 'Guardado en el dispositivo',
  loadError: 'No se pudieron cargar los ajustes. Recarga la página para reintentar.',

  routinesTitle: 'Rutinas',
  routinesHint:
    'Rutinas de cada niño, agrupadas por perfil. Toca un día, ajusta horas con −5/+5 y arrastra las tareas para reordenarlas: se guarda al instante.',
  templateNames: {
    'morning-school': 'Mañana colegio',
    night: 'Rutina de noche',
  } satisfies Record<TemplateId, string>,
  templateCtaTitle: 'Empieza con una plantilla',
  templateCtaIntro:
    'Crea una rutina completa y ajusta horas y días después.',
  addTemplateTitle: 'Añadir plantilla:',
  routineActive: 'Activa',
  routineDaysLabel: 'Días de la semana',
  routineTasksLabel: 'Tareas de la rutina',
  routineConflicts: (names: string) => `Se cruza con: ${names}`,
  taskOverlaps: 'Solapada',
  dragHandle: (name: string) => `Reordenar ${name}`,
  removeTask: (name: string) => `Quitar ${name}`,
  renameTask: (name: string) => `Renombrar ${name}`,
  addTask: 'Añadir tarea',
  addTaskTitle: 'Nueva tarea',
  addTaskIconLabel: 'Icono de la tarea',
  addTaskNameLabel: 'Nombre de la tarea',
  addTaskTimeLabel: 'Hora de la tarea',
  addTaskSubmit: 'Añadir',
  addTaskCancel: 'Cancelar',
  deleteRoutine: 'Eliminar rutina',
  deleteRoutineConfirm: '¿Eliminar la rutina y todas sus tareas?',
  deleteRoutineConfirmYes: 'Sí, eliminar',
  deleteRoutineCancel: 'Conservar',
  dayLetters: {
    0: 'D',
    1: 'L',
    2: 'M',
    3: 'X',
    4: 'J',
    5: 'V',
    6: 'S',
  } satisfies Record<number, string>,
  dayNames: [
    'domingo',
    'lunes',
    'martes',
    'miércoles',
    'jueves',
    'viernes',
    'sábado',
  ],
  timeLess: 'Quitar 5 minutos',
  timeMore: 'Añadir 5 minutos',
  timeLessGlyph: '−',
  timeMoreGlyph: '+',
  timePickerLabel: (taskName: string) => `Hora de ${taskName}`,
  libraryTitle: 'Biblioteca de tareas',
  libraryHint:
    'Todas las tareas disponibles con su duración sugerida. Al aplicar una plantilla, nombre e icono se copian a la rutina.',
  taskDuration: (minutes: number) => `${minutes} min`,
  taskNames: {
    despertarse: 'Despertarse',
    'lavarse-la-cara': 'Lavarse la cara',
    peinarse: 'Peinarse',
    vestirse: 'Vestirse',
    desayunar: 'Desayunar',
    'lavarse-los-dientes': 'Lavarse los dientes',
    'ponerse-los-zapatos': 'Ponerse los zapatos',
    'preparar-la-mochila': 'Preparar la mochila',
    'salir-de-casa': 'Salir de casa',
    'ir-al-bano': 'Ir al baño',
    'hacer-la-cama': 'Hacer la cama',
    'recoger-juguetes': 'Recoger juguetes',
    merendar: 'Merendar',
    deberes: 'Hacer los deberes',
    'leer-un-rato': 'Leer un rato',
    banarse: 'Bañarse',
    'ponerse-el-pijama': 'Ponerse el pijama',
    cenar: 'Cenar',
    'poner-la-mesa': 'Poner la mesa',
    'dar-de-comer-a-la-mascota': 'Dar de comer a la mascota',
    'ropa-al-cesto': 'Ropa al cesto',
    'ponerse-el-abrigo': 'Ponerse el abrigo',
    'beber-agua': 'Beber agua',
    'hacer-ejercicio': 'Hacer ejercicio',
    'regar-las-plantas': 'Regar las plantas',
    'apagar-las-luces': 'Apagar las luces',
    'contar-un-cuento': 'Contar un cuento',
    'ir-a-dormir': 'Ir a dormir',
  } satisfies Record<TaskLibraryId, string>,

  childTitle: 'Modo Niño',
  childIntro:
    'Aquí verás tu rutina con tareas, cuenta atrás y estrellas. Todavía en construcción: llegará en las próximas entregas.',
  childHello: (name: string) => `¡Hola, ${name}!`,
  childSoon: '¡Las estrellas están de camino!',
} as const

export type Texts = typeof es
export type TextKey = keyof Texts
