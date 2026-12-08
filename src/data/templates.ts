/**
 * Plantillas de rutina listas para aplicar. «Mañana colegio»: 07:00–08:00,
 * lunes a viernes. Las horas son minutos desde medianoche (PRD §4).
 */
import type { TaskLibraryId } from './tasks'

export interface TemplateTaskRef {
  taskId: TaskLibraryId
  /** Minutos desde medianoche. */
  startMinutes: number
}

export interface RoutineTemplate {
  id: string
  iconId: string
  days: number[]
  taskRefs: TemplateTaskRef[]
}

export const MORNING_SCHOOL_TEMPLATE_ID = 'morning-school'

export const TEMPLATES = [
  {
    id: MORNING_SCHOOL_TEMPLATE_ID,
    iconId: 'backpack',
    days: [1, 2, 3, 4, 5],
    taskRefs: [
      { taskId: 'despertarse', startMinutes: 7 * 60 },
      { taskId: 'lavarse-la-cara', startMinutes: 7 * 60 + 5 },
      { taskId: 'vestirse', startMinutes: 7 * 60 + 15 },
      { taskId: 'desayunar', startMinutes: 7 * 60 + 25 },
      { taskId: 'lavarse-los-dientes', startMinutes: 7 * 60 + 45 },
      { taskId: 'ponerse-los-zapatos', startMinutes: 7 * 60 + 50 },
      { taskId: 'preparar-la-mochila', startMinutes: 7 * 60 + 55 },
      { taskId: 'salir-de-casa', startMinutes: 8 * 60 },
    ],
  },
] as const satisfies readonly RoutineTemplate[]

export type TemplateId = (typeof TEMPLATES)[number]['id']

export function getTemplate(
  templateId: string,
): (typeof TEMPLATES)[number] | undefined {
  return TEMPLATES.find((template) => template.id === templateId)
}
