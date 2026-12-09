import { normalizeText } from '../crypto/hmac';
import { parseDate, type DateFormat, type IsoDate } from '../dates';
import { parseAmount, type NumberFormat } from '../money';
import type { ColumnMapping, Rule } from '../types';
import { matchRule } from './rules';

export interface MappingOptions {
  mapping: ColumnMapping;
  dateFormat: DateFormat;
  numberFormat: NumberFormat;
  invertSign: boolean;
}

/** Eine Zeile der Bankdatei im Arbeitsspeicher – Rohtexte werden NIE gespeichert. */
export interface RawRow {
  line: number;
  date: IsoDate;
  amount: number;
  counterparty: string;
  purpose: string;
  balance: number | null;
}

export interface RowError { line: number; reason: string }

const cell = (row: string[], idx: number | null) => (idx == null ? '' : (row[idx] ?? '').trim());

export function extractRows(rows: string[][], opts: MappingOptions): { ok: RawRow[]; errors: RowError[] } {
  const ok: RawRow[] = [];
  const errors: RowError[] = [];
  const m = opts.mapping;
  rows.forEach((row, i) => {
    const line = i + 2;
    const dateRaw = cell(row, m.date);
    const date = parseDate(dateRaw, opts.dateFormat);
    if (!date) { errors.push({ line, reason: 'Datum nicht lesbar' }); return; }
    let amount: number | null;
    if (m.amount != null) {
      amount = parseAmount(cell(row, m.amount), opts.numberFormat);
    } else {
      const debitRaw = cell(row, m.debit);
      const creditRaw = cell(row, m.credit);
      const debit = debitRaw ? parseAmount(debitRaw, opts.numberFormat) : 0;
      const credit = creditRaw ? parseAmount(creditRaw, opts.numberFormat) : 0;
      amount = debit == null || credit == null ? null : Math.abs(credit) - Math.abs(debit);
    }
    if (amount == null) { errors.push({ line, reason: 'Betrag nicht lesbar' }); return; }
    if (opts.invertSign) amount = -amount;
    const balRaw = cell(row, m.balance);
    ok.push({
      line,
      date,
      amount,
      counterparty: cell(row, m.counterparty),
      purpose: cell(row, m.purpose),
      balance: balRaw ? parseAmount(balRaw, opts.numberFormat) : null,
    });
  });
  return { ok, errors };
}

/** Rohstring für den Duplikat-Prüfwert. Gleiche Buchungen in derselben Datei werden durchnummeriert. */
export function dedupeMessages(accountId: string, rows: RawRow[]): string[] {
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const base = ['tx', accountId, r.date, r.amount, normalizeText(r.counterparty), normalizeText(r.purpose)].join('|');
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n > 1 ? `${base}|#${n}` : base;
  });
}

export const counterpartyMessage = (r: RawRow) => `cp|${normalizeText(r.counterparty || r.purpose.slice(0, 40))}`;

export function categorize(rules: Rule[], r: RawRow): { categoryId: string | null; label: string } {
  const rule = matchRule(rules, { counterparty: r.counterparty, purpose: r.purpose, amount: r.amount });
  return rule ? { categoryId: rule.categoryId, label: rule.label } : { categoryId: null, label: '' };
}

/** Saldo der jüngsten Buchung (Reihenfolge der Datei berücksichtigen). */
export function latestBalance(rows: RawRow[]): { date: IsoDate; cents: number } | null {
  const withBal = rows.filter((r) => r.balance != null);
  if (!withBal.length) return null;
  const first = withBal[0]!, last = withBal[withBal.length - 1]!;
  const descending = first.date > last.date;
  const maxDate = withBal.reduce((m, r) => (r.date > m ? r.date : m), withBal[0]!.date);
  const sameDay = withBal.filter((r) => r.date === maxDate);
  const pick = descending ? sameDay[0]! : sameDay[sameDay.length - 1]!;
  return { date: pick.date, cents: pick.balance! };
}
