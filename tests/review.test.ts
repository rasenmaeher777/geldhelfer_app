import { describe, expect, it } from 'vitest';
import { defaultReviewMonth, monthReview, notableChanges, rateLevel, yearReview } from '../src/lib/calc/review';
import { defaultCategories } from '../src/lib/store/defaults';
import type { Tx } from '../src/lib/types';

const cats = defaultCategories();
let n = 0;
const tx = (date: string, amount: number, categoryId: string | null): Tx => ({ id: `t${++n}`, date, amount, accountId: 'a', categoryId, label: '', note: '' });

const txs: Tx[] = [];
for (const m of ['2026-07', '2026-08', '2026-09', '2026-10']) {
  txs.push(tx(`${m}-01`, 300000, 'salary'), tx(`${m}-02`, -100000, 'rent'), tx(`${m}-10`, -40000, 'groceries'), tx(`${m}-15`, -20000, 'saving'), tx(`${m}-20`, -50000, 'transfer'));
}
// Oktober: deutlich mehr Restaurant, eine unkategorisierte Ausgabe
txs.push(tx('2026-10-12', -15000, 'restaurant'), tx('2026-10-13', -2500, null));

describe('Monatsrückblick', () => {
  it('rechnet Einnahmen, Ausgaben, Sparen und Rest; Umbuchungen zählen nicht', () => {
    const r = monthReview(txs, cats, '2026-09');
    expect(r.flows.income).toBe(300000);
    expect(r.expenses).toBe(140000);
    expect(r.flows.saving).toBe(20000);
    expect(r.notSpent).toBe(160000);
    expect(r.leftover).toBe(140000);
    expect(r.rate).toBeCloseTo(160000 / 300000);
    expect(r.compareMonths).toEqual(['2026-08', '2026-07']);
  });
  it('vergleicht Kategorien mit dem Durchschnitt und findet Ausreißer', () => {
    const r = monthReview(txs, cats, '2026-10');
    const rest = r.byCategory.find((c) => c.categoryId === 'restaurant')!;
    expect(rest.amount).toBe(15000);
    expect(rest.avg).toBe(0);
    expect(r.uncategorized).toBe(1);
    expect(r.byCategory.some((c) => c.categoryId === null && c.amount === 2500)).toBe(true);
    expect(notableChanges(r).up.map((c) => c.categoryId)).toContain('restaurant');
    expect(r.topExpenses[0]!.amount).toBe(-100000);
  });
  it('wählt den letzten abgeschlossenen Monat mit Daten', () => {
    expect(defaultReviewMonth(txs, '2026-11')).toBe('2026-10');
    expect(defaultReviewMonth(txs, '2027-03')).toBe('2026-10');
    expect(defaultReviewMonth([], '2026-11')).toBe('2026-11');
  });
});

describe('Jahresrückblick', () => {
  it('summiert nur Monate mit Daten und findet besten/schwächsten Monat', () => {
    const y = yearReview(txs, cats, 2026);
    expect(y.monthsWithData).toBe(4);
    expect(y.income).toBe(1200000);
    expect(y.expenses).toBe(4 * 140000 + 17500);
    expect(y.worst!.month).toBe('2026-10');
    expect(y.months).toHaveLength(12);
    expect(y.byCategory[0]!.categoryId).toBe('rent');
  });
  it('Ampel der Sparquote', () => {
    expect(rateLevel(0.2)).toBe('good');
    expect(rateLevel(0.05)).toBe('warn');
    expect(rateLevel(-0.1)).toBe('bad');
    expect(rateLevel(null)).toBeNull();
  });
});
