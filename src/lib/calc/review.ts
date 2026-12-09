/**
 * Rückblick auf vergangene Monate und Jahre: Was kam rein, was ging raus, wohin ging das Geld,
 * und was war anders als sonst? Alle Beträge in Cent; Ausgaben als positive Werte.
 */
import { addMonths, currentMonth, monthOf, type MonthKey } from '../dates';
import type { Category, CategoryType, Tx } from '../types';
import { categoryTypes, expenseKind, txKind } from './common';
import { monthFlows, savingsRate, type MonthFlows } from './livingCosts';

export interface CategoryAmount {
  categoryId: string | null;
  amount: number;
  /** Durchschnitt der Vergleichsmonate (null ohne Vergleichsdaten) */
  avg: number | null;
  /** amount − avg */
  diff: number | null;
  /** Anteil an allen Ausgaben des Monats (0–1) */
  share: number;
}

export interface MonthReview {
  month: MonthKey;
  txCount: number;
  flows: MonthFlows;
  /** fix + variabel */
  expenses: number;
  /** Einnahmen − Ausgaben − Sparen (was auf dem Konto übrig blieb) */
  leftover: number;
  /** Einnahmen − Ausgaben (= nicht für Lebenshaltung verbraucht) */
  notSpent: number;
  rate: number | null;
  byCategory: CategoryAmount[];
  topExpenses: Tx[];
  uncategorized: number;
  /** Vergleichsmonate mit Daten */
  compareMonths: MonthKey[];
  avgIncome: number | null;
  avgExpenses: number | null;
  avgRate: number | null;
}

/** Monate, in denen es mindestens eine Buchung gibt (aufsteigend). */
export function monthsWithData(txs: Tx[]): MonthKey[] {
  return [...new Set(txs.map((t) => monthOf(t.date)))].sort();
}

/**
 * Sinnvoller Startmonat für den Rückblick: der letzte abgeschlossene Monat mit Daten,
 * sonst der jüngste Monat mit Daten, sonst der aktuelle Monat.
 */
export function defaultReviewMonth(txs: Tx[], now: MonthKey = currentMonth()): MonthKey {
  const months = monthsWithData(txs);
  const prev = addMonths(now, -1);
  if (months.includes(prev)) return prev;
  const past = months.filter((m) => m < now);
  return past.at(-1) ?? months.at(-1) ?? now;
}

function expensesByCategory(txs: Tx[], types: Map<string, CategoryType>, month: MonthKey): Map<string | null, number> {
  const map = new Map<string | null, number>();
  for (const t of txs) {
    if (monthOf(t.date) !== month) continue;
    if (!expenseKind(t, types)) continue;
    const key = txKind(t, types) === 'uncategorized' ? null : t.categoryId;
    map.set(key, (map.get(key) ?? 0) - t.amount);
  }
  return map;
}

export function monthReview(txs: Tx[], categories: Category[], month: MonthKey, compareWindow = 6): MonthReview {
  const types = categoryTypes(categories);
  const inMonth = txs.filter((t) => monthOf(t.date) === month);
  const flows = monthFlows(txs, categories, month);
  const expenses = flows.fixed + flows.variable;

  const cur = expensesByCategory(txs, types, month);
  const withData = new Set(monthsWithData(txs));
  const compareMonths: MonthKey[] = [];
  for (let i = 1; i <= compareWindow; i++) {
    const m = addMonths(month, -i);
    if (withData.has(m)) compareMonths.push(m);
  }
  const prevMaps = compareMonths.map((m) => expensesByCategory(txs, types, m));
  const prevFlows = compareMonths.map((m) => monthFlows(txs, categories, m));
  const n = compareMonths.length;

  const ids = new Set<string | null>([...cur.keys(), ...prevMaps.flatMap((p) => [...p.keys()])]);
  const byCategory: CategoryAmount[] = [];
  for (const id of ids) {
    const amount = cur.get(id) ?? 0;
    const avg = n ? Math.round(prevMaps.reduce((s, p) => s + (p.get(id) ?? 0), 0) / n) : null;
    if (amount === 0 && (avg ?? 0) === 0) continue;
    byCategory.push({ categoryId: id, amount, avg, diff: avg == null ? null : amount - avg, share: expenses > 0 ? Math.max(0, amount) / expenses : 0 });
  }
  byCategory.sort((a, b) => b.amount - a.amount || (b.avg ?? 0) - (a.avg ?? 0));

  const topExpenses = inMonth
    .filter((t) => t.amount < 0 && expenseKind(t, types))
    .sort((a, b) => a.amount - b.amount)
    .slice(0, 5);

  const avgOf = (f: (x: MonthFlows) => number) => (n ? Math.round(prevFlows.reduce((s, x) => s + f(x), 0) / n) : null);
  const avgIncome = avgOf((x) => x.income);
  const avgExpenses = avgOf((x) => x.fixed + x.variable);
  const rates = prevFlows.map(savingsRate).filter((r): r is number => r != null);

  return {
    month,
    txCount: inMonth.length,
    flows,
    expenses,
    leftover: flows.income - expenses - flows.saving,
    notSpent: flows.income - expenses,
    rate: savingsRate(flows),
    byCategory,
    topExpenses,
    uncategorized: inMonth.filter((t) => txKind(t, types) === 'uncategorized').length,
    compareMonths,
    avgIncome,
    avgExpenses,
    avgRate: rates.length ? rates.reduce((s, r) => s + r, 0) / rates.length : null,
  };
}

/** Auffällige Kategorien: deutlich mehr oder weniger als im Durchschnitt (mind. 20 € und 15 %). */
export function notableChanges(r: MonthReview, limit = 3): { up: CategoryAmount[]; down: CategoryAmount[] } {
  const relevant = r.byCategory.filter((c) => c.avg != null && c.diff != null && Math.abs(c.diff) >= 2000 && Math.abs(c.diff) >= 0.15 * Math.max(c.avg!, 1));
  return {
    up: relevant.filter((c) => c.diff! > 0).sort((a, b) => b.diff! - a.diff!).slice(0, limit),
    down: relevant.filter((c) => c.diff! < 0).sort((a, b) => a.diff! - b.diff!).slice(0, limit),
  };
}

export interface YearMonth {
  month: MonthKey;
  hasData: boolean;
  income: number;
  expenses: number;
  saving: number;
  /** Einnahmen − Ausgaben (fix+variabel) */
  notSpent: number;
  rate: number | null;
}

export interface YearReview {
  year: number;
  months: YearMonth[];
  income: number;
  expenses: number;
  saving: number;
  notSpent: number;
  rate: number | null;
  monthsWithData: number;
  best: YearMonth | null;
  worst: YearMonth | null;
  byCategory: { categoryId: string | null; amount: number }[];
}

export function yearReview(txs: Tx[], categories: Category[], year: number): YearReview {
  const types = categoryTypes(categories);
  const withData = new Set(monthsWithData(txs));
  const months: YearMonth[] = [];
  for (let m = 1; m <= 12; m++) {
    const key = `${year}-${String(m).padStart(2, '0')}`;
    const f = monthFlows(txs, categories, key);
    months.push({ month: key, hasData: withData.has(key), income: f.income, expenses: f.fixed + f.variable, saving: f.saving, notSpent: f.income - f.fixed - f.variable, rate: savingsRate(f) });
  }
  const data = months.filter((m) => m.hasData);
  const sum = (f: (m: YearMonth) => number) => data.reduce((s, m) => s + f(m), 0);
  const income = sum((m) => m.income);
  const expenses = sum((m) => m.expenses);
  const cats = new Map<string | null, number>();
  for (const t of txs) {
    if (!t.date.startsWith(`${year}-`) || !expenseKind(t, types)) continue;
    const key = txKind(t, types) === 'uncategorized' ? null : t.categoryId;
    cats.set(key, (cats.get(key) ?? 0) - t.amount);
  }
  const ranked = data.filter((m) => m.income > 0 || m.expenses > 0);
  return {
    year,
    months,
    income,
    expenses,
    saving: sum((m) => m.saving),
    notSpent: income - expenses,
    rate: income > 0 ? (income - expenses) / income : null,
    monthsWithData: data.length,
    best: ranked.length ? ranked.reduce((b, m) => (m.notSpent > b.notSpent ? m : b)) : null,
    worst: ranked.length ? ranked.reduce((w, m) => (m.notSpent < w.notSpent ? m : w)) : null,
    byCategory: [...cats].map(([categoryId, amount]) => ({ categoryId, amount })).filter((c) => c.amount > 0).sort((a, b) => b.amount - a.amount),
  };
}

/** Ampel für die Sparquote: gut ≥ 10 %, knapp 0–10 %, schlecht < 0 %. */
export function rateLevel(rate: number | null): 'good' | 'warn' | 'bad' | null {
  if (rate == null) return null;
  return rate >= 0.1 ? 'good' : rate >= 0 ? 'warn' : 'bad';
}
