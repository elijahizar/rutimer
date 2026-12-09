import { es } from '../i18n/es'
import { MAX_GOAL_STARS, useAppStore } from '../stores/app'
import type { Child } from '../types'

interface GoalEditorProps {
  child: Child
}

/**
 * Meta semanal del niño (PRD US-4, issue #9): estrellas (0 = desactivada)
 * y texto del premio (≤ 60 caracteres). Persistencia inmediata, como el
 * resto del editor.
 */
export default function GoalEditor({ child }: GoalEditorProps) {
  const setChildGoalStars = useAppStore((state) => state.setChildGoalStars)
  const setChildRewardText = useAppStore((state) => state.setChildRewardText)

  return (
    <div className="mt-4 rounded-blob bg-cream p-4">
      <p className="font-extrabold text-grape">{es.goalEditorTitle}</p>
      <p className="mt-1 text-xs font-semibold text-ink/55">
        {es.goalEditorHint}
      </p>

      <div className="mt-3 flex items-center justify-between gap-2 rounded-blob bg-white p-2 shadow-cartoon">
        <span className="pl-2 text-sm font-extrabold text-grape">
          {es.goalStarsLabel}
        </span>
        <span className="text-sm font-bold tabular-nums text-ink/70">
          {child.weeklyGoalStars === 0
            ? es.goalOff
            : es.goalStarsValue(child.weeklyGoalStars)}
        </span>
        <div className="flex gap-1">
          <button
            type="button"
            aria-label={es.goalLess}
            disabled={child.weeklyGoalStars === 0}
            onClick={() =>
              void setChildGoalStars(child.id, child.weeklyGoalStars - 1)
            }
            className="size-9 rounded-pill bg-cream text-lg font-black text-grape transition-transform hover:bg-grape/10 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {es.timeLessGlyph}
          </button>
          <button
            type="button"
            aria-label={es.goalMore}
            disabled={child.weeklyGoalStars >= MAX_GOAL_STARS}
            onClick={() =>
              void setChildGoalStars(child.id, child.weeklyGoalStars + 1)
            }
            className="size-9 rounded-pill bg-cream text-lg font-black text-grape transition-transform hover:bg-grape/10 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {es.timeMoreGlyph}
          </button>
        </div>
      </div>

      <label className="mt-3 block">
        <span className="text-sm font-bold text-ink/70">
          {es.weekRewardLabel}
        </span>
        <input
          id={`goal-reward-${child.id}`}
          type="text"
          maxLength={60}
          autoComplete="off"
          value={child.goalRewardText ?? ''}
          placeholder={es.weekRewardPlaceholder}
          onChange={(event) =>
            void setChildRewardText(child.id, event.currentTarget.value)
          }
          className="mt-2 w-full rounded-blob border-2 border-ink/10 bg-white px-4 py-2 font-bold text-ink outline-none transition placeholder:font-semibold placeholder:text-ink/30 focus:border-grape focus:ring-4 focus:ring-grape/20"
        />
      </label>
    </div>
  )
}
