/**
 * Biblioteca de 28 tareas típicas para rutinas de 4–8 años.
 * Los nombres visibles viven en `src/i18n/es.ts` (`es.taskNames`),
 * igual que los avatares. Aquí solo estructura: icono y duración sugerida.
 */

export interface TaskLibraryEntry {
  id: string
  /** Icono dibujado en `src/components/TaskIcon.tsx`. */
  iconId: string
  /** Duración sugerida en minutos (pista para espaciar tareas). */
  suggestedMinutes: number
}

export const TASK_LIBRARY = [
  { id: 'despertarse', iconId: 'wake-up-sun', suggestedMinutes: 10 },
  { id: 'lavarse-la-cara', iconId: 'face-wash', suggestedMinutes: 5 },
  { id: 'peinarse', iconId: 'comb', suggestedMinutes: 5 },
  { id: 'vestirse', iconId: 'shirt', suggestedMinutes: 10 },
  { id: 'desayunar', iconId: 'breakfast-bowl', suggestedMinutes: 20 },
  { id: 'lavarse-los-dientes', iconId: 'toothbrush', suggestedMinutes: 5 },
  { id: 'ponerse-los-zapatos', iconId: 'shoe', suggestedMinutes: 5 },
  { id: 'preparar-la-mochila', iconId: 'backpack', suggestedMinutes: 5 },
  { id: 'salir-de-casa', iconId: 'door-exit', suggestedMinutes: 5 },
  { id: 'ir-al-bano', iconId: 'toilet', suggestedMinutes: 5 },
  { id: 'hacer-la-cama', iconId: 'bed', suggestedMinutes: 5 },
  { id: 'recoger-juguetes', iconId: 'toys', suggestedMinutes: 10 },
  { id: 'merendar', iconId: 'snack', suggestedMinutes: 15 },
  { id: 'deberes', iconId: 'pencil', suggestedMinutes: 30 },
  { id: 'leer-un-rato', iconId: 'book', suggestedMinutes: 15 },
  { id: 'banarse', iconId: 'bath', suggestedMinutes: 20 },
  { id: 'ponerse-el-pijama', iconId: 'pajamas', suggestedMinutes: 5 },
  { id: 'cenar', iconId: 'dinner', suggestedMinutes: 30 },
  { id: 'poner-la-mesa', iconId: 'table-set', suggestedMinutes: 5 },
  { id: 'dar-de-comer-a-la-mascota', iconId: 'pet-bowl', suggestedMinutes: 5 },
  { id: 'ropa-al-cesto', iconId: 'laundry', suggestedMinutes: 5 },
  { id: 'ponerse-el-abrigo', iconId: 'coat', suggestedMinutes: 5 },
  { id: 'beber-agua', iconId: 'water-glass', suggestedMinutes: 5 },
  { id: 'hacer-ejercicio', iconId: 'ball', suggestedMinutes: 15 },
  { id: 'regar-las-plantas', iconId: 'plant', suggestedMinutes: 5 },
  { id: 'apagar-las-luces', iconId: 'lights-off', suggestedMinutes: 2 },
  { id: 'contar-un-cuento', iconId: 'storytelling', suggestedMinutes: 15 },
  { id: 'ir-a-dormir', iconId: 'moon', suggestedMinutes: 5 },
] as const satisfies readonly TaskLibraryEntry[]

export type TaskLibraryId = (typeof TASK_LIBRARY)[number]['id']

/** Icono de biblioteca para cada tarea (total: todas las entradas existen). */
const ICON_BY_TASK: Record<TaskLibraryId, string> = Object.fromEntries(
  TASK_LIBRARY.map((task) => [task.id, task.iconId]),
) as Record<TaskLibraryId, string>

export function getTaskIconId(taskId: TaskLibraryId): string {
  return ICON_BY_TASK[taskId]
}

const SUGGESTED_MINUTES_BY_TASK: Record<TaskLibraryId, number> = Object.fromEntries(
  TASK_LIBRARY.map((task) => [task.id, task.suggestedMinutes]),
) as Record<TaskLibraryId, number>

/**
 * Duración sugerida de una tarea de biblioteca; se copia como snapshot al
 * crear la tarea en una rutina (ADR-0003).
 */
export function getTaskSuggestedMinutes(taskId: TaskLibraryId): number {
  return SUGGESTED_MINUTES_BY_TASK[taskId]
}

const SUGGESTED_MINUTES_BY_ICON = new Map<string, number>(
  TASK_LIBRARY.map((task) => [task.iconId, task.suggestedMinutes]),
)

/**
 * Duración sugerida a partir del icono. Repara rutinas guardadas antes de
 * que existiera el snapshot de duración (ADR-0003): la rutina no guarda el
 * `taskId` de biblioteca, pero el icono sí es único por entrada.
 */
export function getSuggestedMinutesByIcon(iconId: string): number | undefined {
  return SUGGESTED_MINUTES_BY_ICON.get(iconId)
}
