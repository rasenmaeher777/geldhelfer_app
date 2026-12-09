import { addDays, daysInMonth, type IsoDate, type MonthKey } from '../dates';
import type { Account, BalanceEntry, Category, CategoryType, FixedCost, Tx } from '../types';
import { ACCOUNT_TYPES } from '../types';

export type TxKind = CategoryType | 'uncategorized';

export function categoryTypes(categories: Category[]): Map<string, CategoryType> {
  return new Map(categories.map((c) => [c.id, c.type]));
}

/** Typ einer Buchung; unbekannte/gelöschte Kategorien gelten als unkategorisiert. */
export function txKind(tx: Tx, types: Map<string, CategoryType>): TxKind {
  return (tx.categoryId && types.get(tx.categoryId)) || 'uncategorized';
}

/** Zählt eine Buchung als Ausgabe für Lebenshaltung (fix/variabel)? Unkategorisierte Ausgaben gelten als variabel. */
export function expenseKind(tx: Tx, types: Map<string, CategoryType>): 'fixed' | 'variable' | null {
  const k = txKind(tx, types);
  if (k === 'fixed') return 'fixed';
  if (k === 'variable') return 'variable';
  if (k === 'uncategorized' && tx.amount < 0) return 'variable';
  return null;
}

/** Monatswert eines Vertrags (Jahresbetrag ÷ 12). */
export function monthlyAmount(fc: FixedCost): number {
  return Math.round((fc.amountCents * (12 / fc.interval)) / 12);
}

export function isFixedActive(fc: FixedCost, today: IsoDate): boolean {
  return fc.active && (!fc.endDate || fc.endDate >= today);
}

/** Fälligkeitsdatum eines Vertrags im Monat (Tag 31 → letzter Tag des Monats). */
export function dueDateIn(fc: FixedCost, month: MonthKey): IsoDate {
  return `${month}-${String(Math.min(Math.max(1, fc.dueDay), daysInMonth(month))).padStart(2, '0')}`;
}

/** Wird der Vertrag im Monat tatsächlich noch gezahlt? (aktiv, fällig und nicht vor dem Fälligkeitstag beendet) */
export function isPaidInMonth(fc: FixedCost, month: MonthKey): boolean {
  return fc.active && isDueInMonth(fc, Number(month.slice(5, 7))) && (!fc.endDate || fc.endDate >= dueDateIn(fc, month));
}

/** Ist der Vertrag im Monat m (1–12) fällig? */
export function isDueInMonth(fc: FixedCost, month: number): boolean {
  if (fc.interval === 1) return true;
  return (((month - fc.dueMonth) % fc.interval) + fc.interval) % fc.interval === 0;
}

export const isLiabilityAccount = (a: Account) => !!ACCOUNT_TYPES.find((t) => t.value === a.type)?.liability;

/**
 * Aktueller Saldo eines Kontos: letzter Saldo-Eintrag + Buchungen nach diesem Datum.
 * Ohne Saldo-Eintrag: Summe aller Buchungen des Kontos.
 * Mehrere Salden am selben Tag: der zuletzt erfasste gewinnt (IDs sind zufällig und taugen nicht als Reihenfolge).
 */
export function accountBalance(accountId: string, entries: BalanceEntry[], txs: Tx[], asOf?: IsoDate): number {
  const own = entries.filter((e) => e.accountId === accountId && (!asOf || e.date <= asOf));
  const last = own.reduce<BalanceEntry | null>((m, e) => (!m || e.date >= m.date ? e : m), null);
  let sum = last?.cents ?? 0;
  const from = last ? addDays(last.date, 1) : '0000-00-00';
  for (const t of txs) if (t.accountId === accountId && t.date >= from && (!asOf || t.date <= asOf)) sum += t.amount;
  return sum;
}

export function balancesByAccount(accounts: Account[], entries: BalanceEntry[], txs: Tx[]): Map<string, number> {
  return new Map(accounts.map((a) => [a.id, accountBalance(a.id, entries, txs)]));
}
