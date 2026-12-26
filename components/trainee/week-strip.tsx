import { shortWeekdayLabel, toLocalDayKey } from '@/lib/trainee/workout-history';
import {
  DEFAULT_WEEKLY_GOAL,
  countCompletedDaysInCurrentWeek,
  describeWeeklyGoal,
} from '@/lib/trainee/weekly-goal';

/** Faixa da semana (segunda a domingo) com meta semanal clara e dias treinados marcados. */
export function WeekStrip({
  completedDayKeys,
  today = new Date(),
  weeklyTarget = DEFAULT_WEEKLY_GOAL,
}: {
  completedDayKeys: Set<string>;
  today?: Date;
  weeklyTarget?: number;
}) {
  const daysSinceMonday = (today.getDay() + 6) % 7;
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysSinceMonday);
  const weekDates = Array.from({ length: 7 }, (_, dayOffset) => {
    const weekDate = new Date(monday);
    weekDate.setDate(monday.getDate() + dayOffset);
    return weekDate;
  });
  const todayDayKey = toLocalDayKey(today);
  const completedInWeek = countCompletedDaysInCurrentWeek(completedDayKeys, today);
  const goal = describeWeeklyGoal(completedInWeek, weeklyTarget);

  return (
    <div className="space-y-2.5 rounded-2xl border border-line bg-card px-3 py-3">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="text-xs font-extrabold text-muted">Meta da semana</span>
        <span
          aria-label={goal.statusLabel}
          className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
            goal.reached ? 'bg-done-bg text-done-ink' : 'bg-chip text-ink'
          }`}
        >
          {goal.reached ? `${goal.progressText} · meta atingida` : goal.progressText}
        </span>
      </div>

      <div className="flex justify-between">
        {weekDates.map((weekDate) => {
          const weekDayKey = toLocalDayKey(weekDate);
          const isCompleted = completedDayKeys.has(weekDayKey);
          const isToday = weekDayKey === todayDayKey;
          return (
            <div key={weekDayKey} className="flex w-9 flex-col items-center gap-1">
              <span className="text-[11px] font-extrabold text-muted2">
                {shortWeekdayLabel(weekDate.getDay()).charAt(0)}
              </span>
              <span
                className={`flex h-[30px] w-[30px] items-center justify-center rounded-full text-xs font-extrabold ${
                  isCompleted
                    ? 'bg-done text-on-done'
                    : isToday
                      ? 'border-[2.5px] border-brand text-brand-ink'
                      : 'bg-chip text-muted2'
                }`}
                aria-label={isCompleted ? 'Treino concluído' : undefined}
              >
                {isCompleted ? '✓' : weekDate.getDate()}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
