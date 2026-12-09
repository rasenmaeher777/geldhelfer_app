import { describe, expect, it } from 'vitest';
import { forecastMonthEnd, forecastYear } from '../src/lib/calc/forecast';
import { checkGoals, requiredMonthly } from '../src/lib/calc/goals';
import { firstOpen, runAssistant } from '../src/lib/calc/assistant';
import { defaultCategories, defaultSettings } from '../src/lib/store/defaults';
import type { Account, FixedCost } from '../src/lib/types';

const cats = defaultCategories();
let n = 0;
const fc = (p: Partial<FixedCost>): FixedCost => ({
  id: `f${++n}`, name: 'x', amountCents: 0, direction: 'expense', interval: 1, dueDay: 1, dueMonth: 1,
  categoryId: 'rent', accountId: null, endDate: null, noticePeriod: '', note: '', active: true, ...p,
});

describe('Prognose', () => {
  it('bis Monatsende: offene Fixkosten nach Fälligkeitstag und anteilige variable Ausgaben', () => {
    const r = forecastMonthEnd({
      today: '2026-12-10',
      startBalance: 200000,
      fixedCosts: [
        fc({ name: 'Miete', amountCents: 95000, dueDay: 3 }), // schon bezahlt
        fc({ name: 'Strom', amountCents: 8000, dueDay: 15 }),
        fc({ name: 'Gehalt', amountCents: 300000, dueDay: 28, direction: 'income', categoryId: 'salary' }),
        fc({ name: 'Kfz', amountCents: 42000, interval: 12, dueMonth: 3, dueDay: 20 }), // nicht im Dezember
      ],
      accountIds: new Set(),
      txs: [{ id: 't', date: '2026-12-05', amount: -10000, accountId: 'a', categoryId: 'groceries', label: '', note: '' }],
      categories: cats,
      variableMonthly: 62000, // 2.000 Cent/Tag
    });
    expect(r.pending.map((p) => p.name)).toEqual(['Strom', 'Gehalt']);
    expect(r.restDays).toBe(21);
    expect(r.remainingVariable).toBe(42000); // min(2.000×21, 62.000−10.000)
    expect(r.endBalance).toBe(200000 - 8000 + 300000 - 42000);
  });

  it('variabler Rest nicht unter 0', () => {
    const r = forecastMonthEnd({ today: '2026-12-10', startBalance: 0, fixedCosts: [], accountIds: new Set(), categories: cats, variableMonthly: 10000,
      txs: [{ id: 't', date: '2026-12-02', amount: -50000, accountId: 'a', categoryId: 'groceries', label: '', note: '' }] });
    expect(r.remainingVariable).toBe(0);
  });

  it('12 Monate mit Jahreszahlung im richtigen Monat und Warnung bei Minus', () => {
    const r = forecastYear({
      startMonth: '2027-01',
      startBalance: 10000,
      fixedCosts: [
        fc({ name: 'Gehalt', direction: 'income', amountCents: 250000, categoryId: 'salary' }),
        fc({ name: 'Miete', amountCents: 100000 }),
        fc({ name: 'Kfz-Versicherung', amountCents: 60000, interval: 12, dueMonth: 3, categoryId: 'insurance' }),
        fc({ name: 'Sparplan', amountCents: 20000, categoryId: 'saving' }),
      ],
      categories: cats,
      variableMonthly: 100000,
      plannedSavings: 25000,
    });
    expect(r.rows).toHaveLength(12);
    expect(r.rows[0]).toMatchObject({ month: '2027-01', income: 250000, fixed: 100000, saving: 45000, net: 5000, balance: 15000 });
    expect(r.rows[2]!.fixed).toBe(160000);
    expect(r.rows[2]!.big).toEqual([{ name: 'Kfz-Versicherung', amount: 60000 }]);
    expect(r.rows[2]!.balance).toBe(15000 + 5000 - 55000);
    expect(r.negativeMonths).toContain('2027-03');
    expect(r.hints).toEqual(['Im März fällt Kfz-Versicherung an']);
  });
});

describe('Sparziele', () => {
  it('benötigte Monatsrate', () => {
    expect(requiredMonthly(500000, 100000, '2027-12-01', '2026-12-09')).toBe(Math.ceil(400000 / 12));
    expect(requiredMonthly(100, 200, '2027-01-01', '2026-12-09')).toBe(0);
    expect(requiredMonthly(1000, 0, null, '2026-12-09')).toBeNull();
    expect(requiredMonthly(1000, 0, '2026-12-20', '2026-12-09')).toBe(1000); // mind. 1 Monat
  });
  it('Summe der Raten gegen freie Sparrate', () => {
    const fmt = (c: number) => `${c / 100} €`;
    const g = { goal: { id: '', name: '', targetCents: 0, targetDate: null, currentCents: 0, accountId: null, kind: 'custom' as const }, target: 0, current: 0, progress: 0 };
    const res = checkGoals([{ ...g, monthly: 30000 }, { ...g, monthly: 12000 }], 38000, fmt);
    expect(res.ok).toBe(false);
    expect(res.message).toBe('Deine Ziele brauchen 420 €/Monat, frei sind 380 €.');
  });
});

describe('Assistent', () => {
  const acc = (id: string, type: Account['type']): Account => ({ id, name: id, type, emergency: false, liquid: true, interestRate: null, archived: false });
  const base = {
    accounts: [acc('giro', 'giro'), acc('kk', 'kreditkarte')],
    emergencyCurrent: 0, emergencyTarget: 600000, livingKnown: true, freeSavings: 50000, goals: [],
    settings: defaultSettings(), today: '2026-12-09', fmt: (c: number) => String(c),
  };
  it('Schulden zuerst', () => {
    const steps = runAssistant({ ...base, balances: new Map([['giro', 1000], ['kk', -50000]]) });
    expect(firstOpen(steps)?.id).toBe('debt');
  });
  it('danach Notgroschen; ETF erst später', () => {
    const steps = runAssistant({ ...base, balances: new Map([['giro', 1000], ['kk', 0]]) });
    expect(firstOpen(steps)?.id).toBe('emergency');
    expect(steps.find((s) => s.id === 'etf')?.status).toBe('later');
  });
  it('ETF offen, wenn 1–3 erfüllt; manuelle Haken', () => {
    const settings = { ...defaultSettings(), checklist: { employer: 'na' as const } };
    const steps = runAssistant({ ...base, settings, emergencyCurrent: 700000, balances: new Map([['giro', 1000], ['kk', 0]]) });
    expect(steps.find((s) => s.id === 'employer')?.status).toBe('na');
    expect(firstOpen(steps)?.id).toBe('etf');
  });
});
