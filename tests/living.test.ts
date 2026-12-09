import { describe, expect, it } from 'vitest';
import { computeLiving, monthFlows, savingsRate, windowMonths } from '../src/lib/calc/livingCosts';
import { accountBalance, isDueInMonth, monthlyAmount } from '../src/lib/calc/common';
import { defaultCategories } from '../src/lib/store/defaults';
import type { FixedCost, Tx } from '../src/lib/types';

const cats = defaultCategories();
let n = 0;
const tx = (date: string, amount: number, categoryId: string | null): Tx => ({ id: `t${++n}`, date, amount, accountId: 'a', categoryId, label: '', note: '' });
const fc = (p: Partial<FixedCost>): FixedCost => ({
  id: `f${++n}`, name: 'x', amountCents: 0, direction: 'expense', interval: 1, dueDay: 1, dueMonth: 1,
  categoryId: null, accountId: null, endDate: null, noticePeriod: '', note: '', active: true, ...p,
});

describe('Lebenshaltungskosten', () => {
  const today = '2026-12-09';
  const months = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
  const txs: Tx[] = [];
  for (const m of months) {
    txs.push(tx(`${m}-01`, 300000, 'salary'));
    txs.push(tx(`${m}-03`, -95000, 'rent')); // fix, mit Vertrag
    txs.push(tx(`${m}-05`, -6000, 'utilities')); // fix, ohne Vertrag → Durchschnitt
    txs.push(tx(`${m}-10`, -40000, 'groceries'));
    txs.push(tx(`${m}-12`, -20000, 'saving')); // Sparen zählt nicht
    txs.push(tx(`${m}-13`, -50000, 'transfer')); // Umbuchung zählt nicht
  }
  txs.push(tx('2026-11-20', -10000, null)); // unkategorisiert → variabel
  const contracts = [
    fc({ amountCents: 95000, categoryId: 'rent' }),
    fc({ amountCents: 12000, interval: 12, categoryId: 'insurance' }), // 10 €/Monat
    fc({ amountCents: 20000, categoryId: 'saving' }), // Sparplan: keine Lebenshaltung
  ];

  it('Zeitfenster = letzte N volle Monate', () => {
    expect(windowMonths(6, today)).toEqual(months);
  });

  it('keine Doppelzählung von Fixkosten', () => {
    const r = computeLiving({ txs, categories: cats, fixedCosts: contracts, months: 6, emergencyFactor: 3, today });
    expect(r.monthsWithData).toBe(6);
    expect(r.fixedFromContracts).toBe(95000 + 1000);
    expect(r.fixedFromAverages).toBe(6000);
    expect(r.fixedMonthly).toBe(102000);
    // 40.000 + 10.000/6 ≈ 41.667
    expect(r.variableMonthly).toBe(40000 + 1667);
    expect(r.living).toBe(102000 + 41667);
    expect(r.incomeAvg).toBe(300000);
    expect(r.freeSavings).toBe(300000 - 143667);
    expect(r.emergencyTarget).toBe(143667 * 3);
    expect(r.fewData).toBe(false);
    expect(r.rows.find((x) => x.categoryId === 'rent')).toMatchObject({ avg: 95000, fromContracts: true });
  });

  it('Monate ohne Daten zählen nicht, Hinweis bei < 3 Monaten', () => {
    const few = [tx('2026-11-02', -30000, 'groceries'), tx('2026-10-02', -10000, 'groceries')];
    const r = computeLiving({ txs: few, categories: cats, fixedCosts: [], months: 6, emergencyFactor: 3, today });
    expect(r.monthsWithData).toBe(2);
    expect(r.variableMonthly).toBe(20000);
    expect(r.fewData).toBe(true);
  });

  it('Einnahmen aus Verträgen, wenn keine Buchungen', () => {
    const r = computeLiving({ txs: [], categories: cats, fixedCosts: [fc({ direction: 'income', amountCents: 250000, categoryId: 'salary' })], months: 6, emergencyFactor: 3, today });
    expect(r.incomeAvg).toBe(250000);
    expect(r.incomeFromContracts).toBe(true);
  });

  it('Sparquote', () => {
    const f = monthFlows(txs, cats, '2026-11');
    expect(f).toEqual({ income: 300000, fixed: 101000, variable: 50000, saving: 20000 });
    expect(savingsRate(f)).toBeCloseTo((300000 - 151000) / 300000);
    expect(savingsRate({ income: 0, fixed: 1, variable: 1, saving: 0 })).toBeNull();
  });
});

describe('Hilfsfunktionen', () => {
  it('Monatswert und Fälligkeit', () => {
    expect(monthlyAmount(fc({ amountCents: 30000, interval: 3 }))).toBe(10000);
    const q = fc({ interval: 3, dueMonth: 2 });
    expect([1, 2, 3, 4, 5, 8, 11].map((m) => isDueInMonth(q, m))).toEqual([false, true, false, false, true, true, true]);
  });
  it('Kontostand = letzter Saldo + spätere Buchungen', () => {
    const entries = [{ id: '1', accountId: 'a', date: '2026-11-01', cents: 100000, source: 'manual' as const }];
    const t = [tx('2026-11-01', -5000, null), tx('2026-11-02', -2000, null)];
    expect(accountBalance('a', entries, t)).toBe(98000);
    expect(accountBalance('a', [], t)).toBe(-7000);
  });
});
