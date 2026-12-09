import { monthDiff, monthOf, type IsoDate } from '../dates';
import type { Goal } from '../types';

/** Ganze Monate bis zum Zieldatum (mindestens 1). */
export function monthsUntil(targetDate: IsoDate, today: IsoDate): number {
  return Math.max(1, monthDiff(monthOf(today), monthOf(targetDate)));
}

/** Benötigte Monatsrate = (Ziel − aktuell) ÷ Monate bis Zieldatum (aufgerundet auf Cent). */
export function requiredMonthly(target: number, current: number, targetDate: IsoDate | null, today: IsoDate): number | null {
  const gap = target - current;
  if (gap <= 0) return 0;
  if (!targetDate) return null;
  return Math.ceil(gap / monthsUntil(targetDate, today));
}

export interface GoalView {
  goal: Goal;
  target: number;
  current: number;
  progress: number;
  monthly: number | null;
}

export interface GoalsCheck {
  totalMonthly: number;
  free: number;
  ok: boolean;
  message: string;
}

export function checkGoals(views: GoalView[], freeSavings: number, fmt: (c: number) => string): GoalsCheck {
  const total = views.reduce((s, v) => s + (v.monthly ?? 0), 0);
  const ok = total <= Math.max(0, freeSavings);
  const message = total === 0
    ? 'Deine Ziele benötigen aktuell keine monatliche Rate.'
    : ok
      ? `Deine Ziele brauchen ${fmt(total)}/Monat, frei sind ${fmt(freeSavings)} – das passt.`
      : `Deine Ziele brauchen ${fmt(total)}/Monat, frei sind ${fmt(freeSavings)}.`;
  return { totalMonthly: total, free: freeSavings, ok, message };
}
