import { addMonths, currentMonth, monthOf, monthRange, todayIso, type IsoDate, type MonthKey } from '../dates';
import type { Category, FixedCost, Tx } from '../types';
import { categoryTypes, expenseKind, isFixedActive, monthlyAmount, txKind } from './common';

export const NO_CATEGORY_CONTRACT = '__contract-without-category';

export interface LivingInput {
  txs: Tx[];
  categories: Category[];
  fixedCosts: FixedCost[];
  months: number;
  emergencyFactor: number;
  today?: IsoDate;
}

export interface CategoryRow {
  categoryId: string | null;
  type: 'fixed' | 'variable';
  avg: number;
  prevAvg: number | null;
  share: number;
  trend: number | null;
  fromContracts: boolean;
}

export interface LivingResult {
  window: MonthKey[];
  monthsWithData: number;
  fixedMonthly: number;
  fixedFromContracts: number;
  fixedFromAverages: number;
  variableMonthly: number;
  living: number;
  incomeAvg: number;
  incomeFromContracts: boolean;
  freeSavings: number;
  emergencyTarget: number;
  rows: CategoryRow[];
  fewData: boolean;
}

/** Die letzten N vollen Monate vor dem aktuellen Monat. */
export function windowMonths(n: number, today: IsoDate = todayIso()): MonthKey[] {
  const cur = monthOf(today);
  return monthRange(addMonths(cur, -n), addMonths(cur, -1));
}

function stats(txs: Tx[], window: MonthKey[], categories: Category[]) {
  const types = categoryTypes(categories);
  const set = new Set(window);
  const monthsWith = new Set<MonthKey>();
  const byCat = new Map<string | null, number>(); // Ausgaben positiv
  let income = 0;
  for (const t of txs) {
    const m = monthOf(t.date);
    if (!set.has(m)) continue;
    const kind = txKind(t, types);
    if (kind !== 'transfer') monthsWith.add(m);
    if (kind === 'income') income += t.amount;
    const ek = expenseKind(t, types);
    if (ek) {
      const key = kind === 'uncategorized' ? null : t.categoryId;
      byCat.set(key, (byCat.get(key) ?? 0) - t.amount);
    }
  }
  return { monthsWith: monthsWith.size, byCat, income };
}

export function computeLiving(input: LivingInput): LivingResult {
  const today = input.today ?? todayIso();
  const n = Math.min(12, Math.max(3, input.months));
  const window = windowMonths(n, today);
  const prevWindow = window.map((m) => addMonths(m, -n));
  const types = categoryTypes(input.categories);

  const cur = stats(input.txs, window, input.categories);
  const prev = stats(input.txs, prevWindow, input.categories);
  const months = cur.monthsWith;
  const avgOf = (sum: number, mm: number) => (mm > 0 ? Math.round(sum / mm) : 0);

  const activeExpenses = input.fixedCosts.filter((f) => f.direction === 'expense' && isFixedActive(f, today));
  const livingContracts = activeExpenses.filter((f) => {
    const t = f.categoryId ? types.get(f.categoryId) : undefined;
    return t !== 'saving' && t !== 'transfer' && t !== 'income';
  });
  /** Verträge ohne Kategorie bekommen einen eigenen Schlüssel (nicht mit „unkategorisiert“ vermischen). */
  const cKey = (f: FixedCost) => f.categoryId ?? NO_CATEGORY_CONTRACT;
  const contractCats = new Set<string | null>(livingContracts.map(cKey));
  const fixedFromContracts = livingContracts.reduce((s, f) => s + monthlyAmount(f), 0);

  const rows: CategoryRow[] = [];
  let fixedFromAverages = 0;
  let variableMonthly = 0;
  // Kategorien mit Fixkosten-Verträgen: Monatswert aus Verträgen
  const contractByCat = new Map<string | null, number>();
  for (const f of livingContracts) contractByCat.set(cKey(f), (contractByCat.get(cKey(f)) ?? 0) + monthlyAmount(f));

  const catIds = new Set<string | null>([...cur.byCat.keys(), ...contractByCat.keys()]);
  for (const id of catIds) {
    const type = id ? types.get(id) : 'variable';
    const isFixed = type === 'fixed';
    const hasContract = contractCats.has(id);
    let avg: number;
    if (hasContract) {
      avg = contractByCat.get(id) ?? 0;
      // Vertrag in einer variablen Kategorie: Verträge zählen als Fixkosten, Buchungen werden nicht zusätzlich gemittelt
    } else if (isFixed) {
      avg = avgOf(cur.byCat.get(id) ?? 0, months);
      fixedFromAverages += avg;
    } else {
      avg = avgOf(cur.byCat.get(id) ?? 0, months);
      variableMonthly += avg;
    }
    const prevAvg = prev.monthsWith > 0 && !hasContract ? avgOf(prev.byCat.get(id) ?? 0, prev.monthsWith) : null;
    rows.push({
      categoryId: id,
      type: hasContract || isFixed ? 'fixed' : 'variable',
      avg,
      prevAvg,
      share: 0,
      trend: prevAvg && prevAvg > 0 ? (avg - prevAvg) / prevAvg : null,
      fromContracts: hasContract,
    });
  }

  const fixedMonthly = fixedFromContracts + fixedFromAverages;
  const living = fixedMonthly + variableMonthly;
  for (const r of rows) r.share = living > 0 ? r.avg / living : 0;
  rows.sort((a, b) => b.avg - a.avg);

  let incomeAvg = avgOf(cur.income, months);
  let incomeFromContracts = false;
  if (incomeAvg <= 0) {
    const fromContracts = input.fixedCosts
      .filter((f) => f.direction === 'income' && isFixedActive(f, today))
      .reduce((s, f) => s + monthlyAmount(f), 0);
    if (fromContracts > 0) { incomeAvg = fromContracts; incomeFromContracts = true; }
  }

  return {
    window,
    monthsWithData: months,
    fixedMonthly,
    fixedFromContracts,
    fixedFromAverages,
    variableMonthly,
    living,
    incomeAvg,
    incomeFromContracts,
    freeSavings: incomeAvg - living,
    emergencyTarget: Math.round(living * input.emergencyFactor),
    rows: rows.filter((r) => r.avg !== 0 || r.fromContracts),
    fewData: months < 3,
  };
}

export interface MonthFlows {
  income: number;
  fixed: number;
  variable: number;
  saving: number;
}

/** Ein- und Ausgaben eines Monats nach Kategorie-Typ (Ausgaben positiv). Transfers zählen nicht. */
export function monthFlows(txs: Tx[], categories: Category[], month: MonthKey): MonthFlows {
  const types = categoryTypes(categories);
  const f: MonthFlows = { income: 0, fixed: 0, variable: 0, saving: 0 };
  for (const t of txs) {
    if (monthOf(t.date) !== month) continue;
    const kind = txKind(t, types);
    if (kind === 'income') f.income += t.amount;
    else if (kind === 'saving') f.saving -= t.amount;
    else {
      const ek = expenseKind(t, types);
      if (ek) f[ek] -= t.amount;
    }
  }
  return f;
}

/** Sparquote = (Einnahmen − Ausgaben fix+variabel) ÷ Einnahmen. null ohne Einnahmen. */
export function savingsRate(flows: MonthFlows): number | null {
  if (flows.income <= 0) return null;
  return (flows.income - flows.fixed - flows.variable) / flows.income;
}

export { currentMonth };
