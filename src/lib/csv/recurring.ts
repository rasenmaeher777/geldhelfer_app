import { daysBetween, type IsoDate } from '../dates';
import type { Interval } from '../types';

export interface RecurringInput {
  /** HMAC der normalisierten Gegenpartei – kein Klartext */
  key: string;
  date: IsoDate;
  amount: number;
  categoryId: string | null;
  label: string;
}

export interface RecurringSuggestion {
  key: string;
  interval: Interval;
  amountCents: number;
  direction: 'expense' | 'income';
  dueDay: number;
  dueMonth: number;
  categoryId: string | null;
  label: string;
  count: number;
  lastDate: IsoDate;
}

const PERIODS: { interval: Interval; days: number; tol: number }[] = [
  { interval: 1, days: 30.4, tol: 6 },
  { interval: 3, days: 91.3, tol: 12 },
  { interval: 6, days: 182.6, tol: 16 },
  { interval: 12, days: 365.2, tol: 20 },
];

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2);
};

/**
 * Erkennt wiederkehrende Zahlungen: gleiche Gegenpartei (HMAC), Betrag ±10 %,
 * Abstand ~monatlich/quartalsweise/halbjährlich/jährlich, mindestens 2 Vorkommen.
 */
export function detectRecurring(items: RecurringInput[], exclude: Set<string> = new Set()): RecurringSuggestion[] {
  const groups = new Map<string, RecurringInput[]>();
  for (const it of items) {
    if (!it.key || it.amount === 0 || exclude.has(it.key)) continue;
    const g = `${it.key}|${it.amount < 0 ? '-' : '+'}`;
    (groups.get(g) ?? groups.set(g, []).get(g)!).push(it);
  }
  const out: RecurringSuggestion[] = [];
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const med = median(list.map((i) => Math.abs(i.amount)));
    const similar = list
      .filter((i) => Math.abs(Math.abs(i.amount) - med) <= med * 0.1)
      .sort((a, b) => (a.date < b.date ? -1 : 1));
    // Mehrere Buchungen am selben Tag nur einmal zählen
    const dedup = similar.filter((i, idx) => idx === 0 || i.date !== similar[idx - 1]!.date);
    if (dedup.length < 2) continue;
    const gaps = dedup.slice(1).map((i, idx) => daysBetween(dedup[idx]!.date, i.date));
    const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    const period = PERIODS.find((p) => Math.abs(avg - p.days) <= p.tol && gaps.every((g) => Math.abs(g - p.days) <= p.tol * 1.5));
    if (!period) continue;
    const last = dedup[dedup.length - 1]!;
    const lastMonth = Number(last.date.slice(5, 7));
    const amounts = dedup.map((i) => Math.abs(i.amount));
    out.push({
      key: last.key,
      interval: period.interval,
      amountCents: median(amounts),
      direction: last.amount < 0 ? 'expense' : 'income',
      dueDay: Number(last.date.slice(8, 10)),
      dueMonth: ((lastMonth - 1) % period.interval) + 1,
      categoryId: last.categoryId,
      label: last.label,
      count: dedup.length,
      lastDate: last.date,
    });
  }
  return out.sort((a, b) => b.amountCents / b.interval - a.amountCents / a.interval);
}
