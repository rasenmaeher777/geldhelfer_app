import { describe, expect, it } from 'vitest';
import { rebalance } from '../src/lib/calc/rebalance';
import { compound, emergencyPlan, savingsPlan, savingsPlanFormula, withdrawalPlan } from '../src/lib/calc/simulate';
import { estimateVorabpauschale } from '../src/lib/calc/tax';
import { depotValue, priceFor } from '../src/lib/calc/wealth';
import { FALLBACK_CONFIG } from '../src/lib/marketData';
import type { Holding } from '../src/lib/types';

describe('Vorabpauschale', () => {
  const base = { valueStart: 1_000_000, valueEnd: 1_100_000, distributions: 0, basiszins: 0.032, fundType: 'aktienfonds' as const, allowanceLeft: 0, churchRate: 0, tax: FALLBACK_CONFIG.tax };
  it('Beispiel 10.000 €, 3,2 %, Aktienfonds', () => {
    const r = estimateVorabpauschale(base);
    expect(r.basisertrag).toBe(22400);
    expect(r.vorabpauschale).toBe(22400);
    expect(r.taxable).toBe(15680);
    expect(r.totalTax).toBe(4136); // 39,20 € + 2,16 € Soli
  });
  it('begrenzt auf Wertzuwachs, Ausschüttungen abgezogen, Freibetrag', () => {
    expect(estimateVorabpauschale({ ...base, valueEnd: 1_010_000 }).vorabpauschale).toBe(10000);
    expect(estimateVorabpauschale({ ...base, valueEnd: 900_000 }).vorabpauschale).toBe(0);
    expect(estimateVorabpauschale({ ...base, distributions: 5000 }).vorabpauschale).toBe(17400);
    expect(estimateVorabpauschale({ ...base, allowanceLeft: 100000 }).totalTax).toBe(0);
    expect(estimateVorabpauschale({ ...base, fundType: 'mischfonds' }).taxable).toBe(19040);
  });
  it('Kirchensteuer senkt Abgeltungsteuer leicht', () => {
    const r = estimateVorabpauschale({ ...base, churchRate: 0.09 });
    expect(r.abgeltung).toBeLessThan(3920);
    expect(r.church).toBeGreaterThan(0);
  });
});

describe('Simulationen', () => {
  it('Sparplan entspricht der Formel', () => {
    const pts = savingsPlan({ start: 1_000_000, monthly: 20000, years: 20, dynamic: 0, rate: 0.05, inflation: 0.02 });
    expect(pts.at(-1)!.nominal).toBe(Math.round(savingsPlanFormula(1_000_000, 20000, 0.05, 20)));
    expect(pts.at(-1)!.contributions).toBe(1_000_000 + 20000 * 240);
    expect(pts.at(-1)!.real).toBe(Math.round(pts.at(-1)!.nominal / Math.pow(1.02, 20)));
  });
  it('Dynamik erhöht Einzahlungen', () => {
    const p = savingsPlan({ start: 0, monthly: 10000, years: 2, dynamic: 0.1, rate: 0, inflation: 0 });
    expect(p[2]!.contributions).toBe(120000 + 132000);
  });
  it('Entnahmeplan ohne Zins reicht Kapital ÷ Rate Monate', () => {
    expect(withdrawalPlan({ capital: 1_200_000, monthly: 100000, rate: 0, inflation: 0, indexed: false }).months).toBe(12);
    expect(withdrawalPlan({ capital: 1_000_000, monthly: 1000, rate: 0.05, inflation: 0, indexed: false }).months).toBeNull();
  });
  it('Zinseszins und Notgroschen', () => {
    expect(compound(100000, 0.12, 1).end).toBe(Math.round(100000 * Math.pow(1.01, 12)));
    expect(emergencyPlan(200000, 3, 300000, 50000)).toEqual({ target: 600000, gap: 300000, months: 6 });
  });
});

describe('Rebalancing', () => {
  it('füllt Untergewichtungen exakt', () => {
    const r = rebalance({ equity_etf: 700000, bond_etf: 100000, money_market: 200000 }, { equity_etf: 70, bond_etf: 10, money_market: 20 }, 100000);
    expect(r.buys).toEqual({ equity_etf: 70000, bond_etf: 10000, money_market: 20000 });
  });
  it('nur Käufe, Übergewicht nur als Info', () => {
    const r = rebalance({ equity_etf: 900000, bond_etf: 0, money_market: 100000 }, { equity_etf: 70, bond_etf: 10, money_market: 20 }, 50000);
    expect(Object.values(r.buys).every((v) => v! > 0)).toBe(true);
    expect(Object.values(r.buys).reduce((a, b) => a! + b!, 0)).toBe(50000);
    expect(r.buys.equity_etf).toBeUndefined();
    expect(r.overweight.equity_etf).toBeGreaterThan(0);
  });
});

describe('Depotwert', () => {
  const h: Holding = { id: 'h', name: 'ETF', symbol: 'ABC', assetClass: 'equity_etf', quantity: 10, costBasisCents: null, fundType: 'aktienfonds', distributing: false, manualPrice: null, valueAtYearStartCents: null };
  const market = { updated: '2026-12-09T00:00:00Z', fx: { base: 'EUR' as const, date: '2026-12-09', rates: { USD: 1.25 } }, quotes: { ABC: { price: 125, currency: 'USD', date: '2026-12-09', source: 'alphavantage' } } };
  it('rechnet Fremdwährung in EUR um', () => {
    expect(priceFor(h, market).cents).toBe(10000);
    expect(depotValue([h], market)).toBe(100000);
  });
  it('manueller Kurs, wenn kein Marktkurs oder neuer', () => {
    expect(depotValue([{ ...h, symbol: 'X', manualPrice: { cents: 5000, date: '2026-12-01' } }], market)).toBe(50000);
    expect(priceFor({ ...h, manualPrice: { cents: 5000, date: '2026-12-10' } }, market).source).toBe('manual');
  });
});
