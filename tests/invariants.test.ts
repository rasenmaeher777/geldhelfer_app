/**
 * Eigenschaftstests mit vielen zufälligen (aber reproduzierbaren) Eingaben:
 * Sie prüfen Regeln, die für JEDE Eingabe gelten müssen – z. B. „Summen gehen auf“.
 */
import { describe, expect, it } from 'vitest';
import { centsToInput, formatCents, parseAmount } from '../src/lib/money';
import { computeLiving, monthFlows } from '../src/lib/calc/livingCosts';
import { accountBalance } from '../src/lib/calc/common';
import { forecastYear } from '../src/lib/calc/forecast';
import { rebalance } from '../src/lib/calc/rebalance';
import { estimateVorabpauschale } from '../src/lib/calc/tax';
import { savingsPlan, withdrawalPlan } from '../src/lib/calc/simulate';
import { defaultCategories } from '../src/lib/store/defaults';
import { FALLBACK_CONFIG } from '../src/lib/marketData';
import { ASSET_CLASSES, type AssetClass, type FixedCost, type Interval, type Tx } from '../src/lib/types';
import { addMonths, isoFromParts } from '../src/lib/dates';
import { bal, fc, nb, rng, tx } from './helpers';

const cats = defaultCategories();
const RUNS = 300;

function randomTxs(r: ReturnType<typeof rng>, count: number): Tx[] {
  const ids = [...cats.map((c) => c.id), null, 'geloescht'];
  return Array.from({ length: count }, () => {
    const month = addMonths('2026-01', r.int(0, 11));
    const day = r.int(1, 28);
    const amount = r.int(-500000, 500000);
    return tx(`${month}-${String(day).padStart(2, '0')}`, amount === 0 ? 1 : amount, r.pick(ids), r.pick(['giro', 'tg']));
  });
}

function randomContracts(r: ReturnType<typeof rng>, count: number): FixedCost[] {
  const ids = [...cats.map((c) => c.id), null];
  return Array.from({ length: count }, () => fc({
    amountCents: r.int(1, 300000),
    direction: r.bool(0.2) ? 'income' : 'expense',
    interval: r.pick([1, 3, 6, 12] as Interval[]),
    dueMonth: r.int(1, 12),
    dueDay: r.int(1, 31),
    categoryId: r.pick(ids),
    active: r.bool(0.9),
    endDate: r.bool(0.2) ? isoFromParts(2026, r.int(1, 12), r.int(1, 28)) : null,
  }));
}

describe('Geldbeträge', () => {
  it('Parse(Format(x)) = x für beliebige Beträge, beide Zahlformate', () => {
    const r = rng(1);
    for (let i = 0; i < 2000; i++) {
      const c = r.int(-10_000_000_000, 10_000_000_000);
      expect(parseAmount(centsToInput(c), 'de')).toBe(c);
      expect(parseAmount(nb(formatCents(c)).replace('−', '-'), 'de')).toBe(c);
      const en = (c < 0 ? '-' : '') + (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: 2 });
      expect(parseAmount(en, 'en')).toBe(c);
    }
  });
});

describe('Lebenshaltung', () => {
  it('Summen gehen für beliebige Daten auf', () => {
    const r = rng(2);
    for (let i = 0; i < RUNS; i++) {
      const months = r.int(1, 14);
      const res = computeLiving({ txs: randomTxs(r, r.int(0, 80)), categories: cats, fixedCosts: randomContracts(r, r.int(0, 8)), months, emergencyFactor: r.int(1, 12), today: '2026-12-15' });
      expect(res.fixedMonthly).toBe(res.fixedFromContracts + res.fixedFromAverages);
      expect(res.living).toBe(res.fixedMonthly + res.variableMonthly);
      expect(res.freeSavings).toBe(res.incomeAvg - res.living);
      expect(res.rows.reduce((s, x) => s + x.avg, 0)).toBe(res.living);
      for (const v of [res.living, res.incomeAvg, res.fixedMonthly, res.variableMonthly, res.emergencyTarget]) expect(Number.isInteger(v)).toBe(true);
      expect(res.window.length).toBe(Math.min(12, Math.max(3, months)));
      expect(res.monthsWithData).toBeLessThanOrEqual(res.window.length);
      // Verträge zählen immer vollständig, nie doppelt
      const contractSum = res.rows.filter((x) => x.fromContracts).reduce((s, x) => s + x.avg, 0);
      expect(contractSum).toBe(res.fixedFromContracts);
    }
  });

  it('Monatsflüsse: Einnahmen − Ausgaben − Sparen + Umbuchungen + ignorierte Eingänge = Saldo der Buchungen', () => {
    const r = rng(3);
    for (let i = 0; i < RUNS; i++) {
      const txs = randomTxs(r, 60);
      const month = addMonths('2026-01', r.int(0, 11));
      const f = monthFlows(txs, cats, month);
      const inMonth = txs.filter((t) => t.date.startsWith(month));
      const type = (t: Tx) => cats.find((c) => c.id === t.categoryId)?.type ?? 'uncategorized';
      const transfers = inMonth.filter((t) => type(t) === 'transfer').reduce((s, t) => s + t.amount, 0);
      const ignoredIn = inMonth.filter((t) => type(t) === 'uncategorized' && t.amount > 0).reduce((s, t) => s + t.amount, 0);
      const total = inMonth.reduce((s, t) => s + t.amount, 0);
      expect(f.income - f.fixed - f.variable - f.saving + transfers + ignoredIn).toBe(total);
    }
  });
});

describe('Kontostand', () => {
  it('eine Buchung nach dem letzten Saldo verändert den Stand um genau ihren Betrag', () => {
    const r = rng(4);
    for (let i = 0; i < RUNS; i++) {
      const entries = Array.from({ length: r.int(0, 4) }, () => bal('giro', isoFromParts(2026, r.int(1, 6), r.int(1, 28)), r.int(-100000, 1000000)));
      const txs = randomTxs(r, 30);
      const before = accountBalance('giro', entries, txs);
      const amount = r.int(-99999, 99999);
      expect(accountBalance('giro', entries, [...txs, tx('2026-12-31', amount, null, 'giro')])).toBe(before + amount);
      expect(accountBalance('giro', entries, [...txs, tx('2026-12-31', amount, null, 'anderes')])).toBe(before);
    }
  });
});

describe('Prognose', () => {
  it('Kette der Kontostände und Jahressummen für beliebige Verträge', () => {
    const r = rng(5);
    for (let i = 0; i < RUNS; i++) {
      const contracts = randomContracts(r, r.int(0, 10)).map((c) => ({ ...c, endDate: null, active: true }));
      const start = r.int(-500000, 500000);
      const planned = r.int(0, 50000);
      const variable = r.int(0, 200000);
      const res = forecastYear({ startMonth: addMonths('2027-01', r.int(0, 11)), startBalance: start, fixedCosts: contracts, categories: cats, variableMonthly: variable, plannedSavings: planned });
      expect(res.rows).toHaveLength(12);
      expect(res.rows.at(-1)!.balance).toBe(start + res.rows.reduce((s, x) => s + x.net, 0));
      const types = new Map(cats.map((c) => [c.id, c.type]));
      const yearly = (f: FixedCost) => f.amountCents * (12 / f.interval);
      const expectIncome = contracts.filter((c) => c.direction === 'income').reduce((s, c) => s + yearly(c), 0);
      const expectFixed = contracts.filter((c) => c.direction === 'expense' && !['saving', 'transfer'].includes(types.get(c.categoryId ?? '') ?? '')).reduce((s, c) => s + yearly(c), 0);
      expect(res.rows.reduce((s, x) => s + x.income, 0)).toBe(expectIncome);
      expect(res.rows.reduce((s, x) => s + x.fixed, 0)).toBe(expectFixed);
      expect(res.negativeMonths).toEqual(res.rows.filter((x) => x.balance < 0).map((x) => x.month));
    }
  });
});

describe('Rebalancing', () => {
  it('verteilt genau die Sparrate, nur Käufe, nur in Zielklassen, nie über das Ziel hinaus', () => {
    const r = rng(6);
    const classes = ASSET_CLASSES.map((c) => c.value);
    for (let i = 0; i < 1000; i++) {
      const current: Partial<Record<AssetClass, number>> = {};
      const target: Partial<Record<AssetClass, number>> = {};
      for (const c of classes) {
        if (r.bool(0.6)) current[c] = r.int(0, 5_000_000);
        if (r.bool(0.5)) target[c] = r.int(0, 100);
      }
      const contribution = r.int(1, 1_000_000);
      const res = rebalance(current, target, contribution);
      const tSum = Object.values(target).reduce((a, b) => a + b!, 0);
      const buys = Object.entries(res.buys) as [AssetClass, number][];
      if (tSum <= 0) { expect(buys).toEqual([]); continue; }
      expect(buys.reduce((s, [, v]) => s + v, 0)).toBe(contribution);
      const total = Object.values(current).reduce((a, b) => a + b!, 0) + contribution;
      for (const [c, v] of buys) {
        expect(Number.isInteger(v) && v > 0).toBe(true);
        expect(target[c]).toBeGreaterThan(0);
        const desired = (total * target[c]!) / tSum;
        // Höchstens Rundungsrest (wenige Cent) über dem Ziel – außer die Rate übersteigt alle Lücken
        const deficitSum = classes.reduce((s, k) => s + Math.max(0, (total * (target[k] ?? 0)) / tSum - (current[k] ?? 0)), 0);
        if (deficitSum >= contribution) expect((current[c] ?? 0) + v).toBeLessThanOrEqual(desired + classes.length);
      }
    }
  });
});

describe('Steuer und Simulationen', () => {
  it('Vorabpauschale: Steuer nie negativ, nie über 30 % der Vorabpauschale, monoton im Freibetrag', () => {
    const r = rng(7);
    for (let i = 0; i < RUNS; i++) {
      const input = {
        valueStart: r.int(0, 50_000_000), valueEnd: r.int(0, 60_000_000), distributions: r.bool() ? 0 : r.int(0, 500_000),
        basiszins: r.int(0, 500) / 10000, fundType: r.pick(['aktienfonds', 'mischfonds', 'sonstige', 'kein'] as const),
        allowanceLeft: r.int(0, 200_000), churchRate: r.pick([0, 0.08, 0.09]), tax: FALLBACK_CONFIG.tax,
      };
      const a = estimateVorabpauschale(input);
      const b = estimateVorabpauschale({ ...input, allowanceLeft: input.allowanceLeft + r.int(0, 100_000) });
      expect(a.totalTax).toBeGreaterThanOrEqual(0);
      expect(a.vorabpauschale).toBeLessThanOrEqual(a.basisertrag);
      expect(a.totalTax).toBeLessThanOrEqual(Math.ceil(a.vorabpauschale * 0.3) + 2);
      expect(b.totalTax).toBeLessThanOrEqual(a.totalTax);
      expect(a.taxable + a.teilfreistellung).toBe(a.vorabpauschale);
    }
  });

  it('Sparplan: mehr Rendite → mehr Endwert; Einzahlungen unabhängig von der Rendite', () => {
    const r = rng(8);
    for (let i = 0; i < 100; i++) {
      const base = { start: r.int(0, 5_000_000), monthly: r.int(0, 200_000), years: r.int(1, 40), dynamic: r.int(0, 5) / 100, inflation: r.int(0, 4) / 100 };
      const lo = savingsPlan({ ...base, rate: 0.02 }).at(-1)!;
      const hi = savingsPlan({ ...base, rate: 0.07 }).at(-1)!;
      expect(hi.nominal).toBeGreaterThanOrEqual(lo.nominal);
      expect(hi.contributions).toBe(lo.contributions);
      expect(lo.nominal).toBeGreaterThanOrEqual(lo.contributions - 1);
      expect(lo.real).toBeLessThanOrEqual(lo.nominal);
    }
  });

  it('Entnahme: nie mehr entnommen als Kapital + Zinsen; ohne Zins genau das Kapital', () => {
    const r = rng(9);
    for (let i = 0; i < 100; i++) {
      const capital = r.int(1, 50_000_000);
      const monthly = r.int(1, 1_000_000);
      const res = withdrawalPlan({ capital, monthly, rate: 0, inflation: r.int(0, 5) / 100, indexed: r.bool() });
      if (res.months != null) expect(res.totalWithdrawn).toBe(capital);
      expect(res.points.every((p) => p.capital >= 0)).toBe(true);
    }
  });
});
