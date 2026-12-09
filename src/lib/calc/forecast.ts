import { addMonths, daysInMonth, monthOf, monthName, parseMonth, type IsoDate, type MonthKey } from '../dates';
import type { Category, FixedCost, Tx } from '../types';
import { categoryTypes, expenseKind, isDueInMonth, isFixedActive } from './common';

export interface MonthEndInput {
  today: IsoDate;
  /** aktueller Saldo der Girokonten */
  startBalance: number;
  fixedCosts: FixedCost[];
  /** Konten, deren Verträge berücksichtigt werden (Girokonten); null-Konto zählt immer */
  accountIds: Set<string>;
  txs: Tx[];
  categories: Category[];
  variableMonthly: number;
}

export interface PendingItem { id: string; name: string; day: number; amount: number }

export interface MonthEndResult {
  startBalance: number;
  pending: PendingItem[];
  pendingIncome: number;
  pendingExpenses: number;
  variableSpent: number;
  remainingVariable: number;
  restDays: number;
  endBalance: number;
}

const signed = (f: FixedCost) => (f.direction === 'income' ? f.amountCents : -f.amountCents);

/**
 * Kontostand bis Monatsende: Saldo + noch fällige Fixkosten/Einnahmen (nach Fälligkeitstag)
 * − anteilige variable Ausgaben (Ø-Tagesrate × Resttage, höchstens Ø-Monatswert abzüglich bereits ausgegebener Beträge, nicht unter 0).
 */
export function forecastMonthEnd(input: MonthEndInput): MonthEndResult {
  const month = monthOf(input.today);
  const { m } = parseMonth(month);
  const day = Number(input.today.slice(8, 10));
  const dim = daysInMonth(month);
  const restDays = dim - day;
  const pending: PendingItem[] = [];
  for (const f of input.fixedCosts) {
    if (!isFixedActive(f, input.today) || !isDueInMonth(f, m)) continue;
    if (f.accountId && !input.accountIds.has(f.accountId)) continue;
    const due = Math.min(f.dueDay, dim);
    if (due > day) pending.push({ id: f.id, name: f.name, day: due, amount: signed(f) });
  }
  pending.sort((a, b) => a.day - b.day);
  const types = categoryTypes(input.categories);
  let variableSpent = 0;
  for (const t of input.txs) {
    if (monthOf(t.date) === month && t.date <= input.today && expenseKind(t, types) === 'variable') variableSpent -= t.amount;
  }
  const dailyRate = input.variableMonthly / dim;
  const remainingVariable = Math.max(0, Math.round(Math.min(dailyRate * restDays, input.variableMonthly - variableSpent)));
  const pendingIncome = pending.filter((p) => p.amount > 0).reduce((s, p) => s + p.amount, 0);
  const pendingExpenses = pending.filter((p) => p.amount < 0).reduce((s, p) => s + p.amount, 0);
  return {
    startBalance: input.startBalance,
    pending,
    pendingIncome,
    pendingExpenses,
    variableSpent,
    remainingVariable,
    restDays,
    endBalance: input.startBalance + pendingIncome + pendingExpenses - remainingVariable,
  };
}

export interface YearInput {
  /** erster Prognosemonat (i. d. R. nächster Monat) */
  startMonth: MonthKey;
  startBalance: number;
  fixedCosts: FixedCost[];
  categories: Category[];
  variableMonthly: number;
  /** geplante Sparraten (z. B. Sparziele) als Abfluss pro Monat */
  plannedSavings: number;
  months?: number;
  /** ab diesem Betrag gilt eine nicht-monatliche Zahlung als „groß“ */
  bigThreshold?: number;
}

export interface YearRow {
  month: MonthKey;
  income: number;
  fixed: number;
  saving: number;
  variable: number;
  net: number;
  balance: number;
  big: { name: string; amount: number }[];
}

export interface YearResult {
  rows: YearRow[];
  negativeMonths: MonthKey[];
  hints: string[];
}

/** 12-Monats-Prognose: wiederkehrende Einnahmen, Fixkosten im Fälligkeitsmonat, Ø variable Ausgaben, geplante Sparraten. */
export function forecastYear(input: YearInput): YearResult {
  const n = input.months ?? 12;
  const threshold = input.bigThreshold ?? 10000;
  const types = categoryTypes(input.categories);
  const rows: YearRow[] = [];
  let balance = input.startBalance;
  for (let i = 0; i < n; i++) {
    const month = addMonths(input.startMonth, i);
    const { m } = parseMonth(month);
    const firstDay = `${month}-01`;
    let income = 0, fixed = 0, saving = 0;
    const big: YearRow['big'] = [];
    for (const f of input.fixedCosts) {
      if (!isFixedActive(f, firstDay) || !isDueInMonth(f, m)) continue;
      if (f.direction === 'income') { income += f.amountCents; continue; }
      const t = f.categoryId ? types.get(f.categoryId) : undefined;
      if (t === 'saving') saving += f.amountCents;
      else if (t !== 'transfer') fixed += f.amountCents;
      if (f.interval > 1 && f.amountCents >= threshold) big.push({ name: f.name, amount: f.amountCents });
    }
    saving += input.plannedSavings;
    const variable = input.variableMonthly;
    const net = income - fixed - saving - variable;
    balance += net;
    rows.push({ month, income, fixed, saving, variable, net, balance, big });
  }
  const negativeMonths = rows.filter((r) => r.balance < 0).map((r) => r.month);
  const hints = rows.flatMap((r) => r.big.map((b) => `Im ${monthName(parseMonth(r.month).m)} fällt ${b.name} an`));
  return { rows, negativeMonths, hints };
}
