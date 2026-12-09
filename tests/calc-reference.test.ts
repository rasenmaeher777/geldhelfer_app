/**
 * Referenzrechnungen: Jeder Sollwert ist im Kommentar von Hand hergeleitet,
 * damit Fehlkalkulationen nicht unbemerkt in die App gelangen.
 */
import { describe, expect, it } from 'vitest';
import { accountBalance, isDueInMonth, monthlyAmount } from '../src/lib/calc/common';
import { computeLiving, monthFlows, NO_CATEGORY_CONTRACT, savingsRate, type LivingResult } from '../src/lib/calc/livingCosts';
import { forecastMonthEnd, forecastYear } from '../src/lib/calc/forecast';
import { monthsUntil, requiredMonthly } from '../src/lib/calc/goals';
import { estimateVorabpauschale } from '../src/lib/calc/tax';
import { compound, emergencyPlan, savingsPlan, savingsPlanFormula, withdrawalPlan } from '../src/lib/calc/simulate';
import { rebalance } from '../src/lib/calc/rebalance';
import { allocation, depotValue, holdingValue, netWorth, priceFor } from '../src/lib/calc/wealth';
import { emergencyStatus } from '../src/lib/calc/summary';
import { goalViews } from '../src/lib/views';
import { detectRecurring } from '../src/lib/csv/recurring';
import { extractRows, latestBalance } from '../src/lib/csv/importer';
import { defaultCategories, emptyData } from '../src/lib/store/defaults';
import { FALLBACK_CONFIG, type MarketData } from '../src/lib/marketData';
import type { AppData } from '../src/lib/types';
import { acc, bal, fc, goal, holding, tx } from './helpers';

const cats = defaultCategories();

describe('Kontostand', () => {
  it('bei zwei Salden am selben Tag gewinnt der zuletzt erfasste (Korrektur)', () => {
    // IDs sind zufällig – die Reihenfolge der Erfassung muss entscheiden, nicht die ID
    const entries = [bal('a', '2026-11-01', 100000, 'zzz'), bal('a', '2026-11-01', 90000, 'aaa')];
    expect(accountBalance('a', entries, [])).toBe(90000);
    expect(accountBalance('a', [...entries].reverse(), [])).toBe(100000);
  });

  it('Stichtag und Buchungen am Saldo-Tag', () => {
    const entries = [bal('a', '2026-11-01', 100000), bal('a', '2026-12-01', 50000)];
    const txs = [tx('2026-11-15', -1000, null, 'a'), tx('2026-12-01', -500, null, 'a'), tx('2026-12-05', -2000, null, 'a'), tx('2026-12-05', -7, null, 'b')];
    expect(accountBalance('a', entries, txs, '2026-11-30')).toBe(99000); // 1.000 € − 10 €
    expect(accountBalance('a', entries, txs)).toBe(48000); // Saldo 01.12. enthält die Buchung vom 01.12. bereits
    expect(accountBalance('a', [], txs)).toBe(-3500);
  });
});

describe('Verträge: Monatswert und Fälligkeit', () => {
  it('Rundung des Monatswerts', () => {
    expect(monthlyAmount(fc({ amountCents: 10000, interval: 3 }))).toBe(3333); // 33,33 €
    expect(monthlyAmount(fc({ amountCents: 10001, interval: 6 }))).toBe(1667); // 16,668 €
    expect(monthlyAmount(fc({ amountCents: 120000, interval: 12 }))).toBe(10000);
    expect(monthlyAmount(fc({ amountCents: 4999, interval: 1 }))).toBe(4999);
  });

  it('jeder Rhythmus und Startmonat: richtige Anzahl Fälligkeiten pro Jahr', () => {
    for (const interval of [1, 3, 6, 12] as const) {
      for (let dueMonth = 1; dueMonth <= 12; dueMonth++) {
        const f = fc({ interval, dueMonth, amountCents: 1200 });
        const due = Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => isDueInMonth(f, m));
        expect(due).toHaveLength(12 / interval);
        if (interval > 1) expect(due).toContain(dueMonth);
        // Jahressumme = Betrag × Anzahl Fälligkeiten = Monatswert × 12
        expect(due.length * f.amountCents).toBe(monthlyAmount(f) * 12);
      }
    }
  });
});

describe('Lebenshaltungskosten – Referenzfall', () => {
  const today = '2026-12-09'; // Fenster (3 Monate): Sep, Okt, Nov 2026; Vorperiode: Jun, Jul, Aug
  const W = ['2026-09', '2026-10', '2026-11'];
  const txs = [
    ...W.map((m) => tx(`${m}-01`, 300000, 'salary')),
    tx('2026-10-20', 15000, 'income-other'),
    ...W.map((m) => tx(`${m}-03`, -95000, 'rent')), // Mietvertrag ist beendet → Durchschnitt
    ...W.map((m) => tx(`${m}-10`, -30000, 'groceries')),
    tx('2026-10-11', 6000, 'groceries'), // Erstattung
    ...W.map((m) => tx(`${m}-05`, -3000, 'leisure')), // Fitness mit Vertrag in variabler Kategorie
    tx('2026-11-06', -1000, 'leisure'),
    tx('2026-11-12', -3000, 'ghost'), // gelöschte Kategorie → unkategorisiert
    tx('2026-11-13', -250000, 'transfer'),
    tx('2026-11-14', -40000, 'saving'),
    ...['2026-06', '2026-07', '2026-08'].map((m) => tx(`${m}-10`, -20000, 'groceries')),
  ];
  const contracts = [
    fc({ amountCents: 95000, categoryId: 'rent', endDate: '2026-11-30' }), // beendet
    fc({ amountCents: 50000, categoryId: 'insurance', active: false }), // pausiert
    fc({ amountCents: 5000, categoryId: null }), // ohne Kategorie
    fc({ amountCents: 3000, categoryId: 'leisure' }), // Vertrag in variabler Kategorie
    fc({ amountCents: 40000, categoryId: 'saving' }), // Sparplan zählt nicht
    fc({ amountCents: 1000, categoryId: 'transfer' }), // Umbuchung zählt nicht
  ];
  const r = computeLiving({ txs, categories: cats, fixedCosts: contracts, months: 3, emergencyFactor: 3, today });

  it('Summen', () => {
    // Verträge: 50,00 (ohne Kategorie) + 30,00 (Fitness) = 80,00 €
    expect(r.fixedFromContracts).toBe(8000);
    // Miete ohne aktiven Vertrag: 3 × 950 € ÷ 3 = 950 €
    expect(r.fixedFromAverages).toBe(95000);
    expect(r.fixedMonthly).toBe(103000);
    // Lebensmittel: (900 − 60) ÷ 3 = 280 €; unkategorisiert: 30 ÷ 3 = 10 €; Fitness-Buchungen nicht doppelt
    expect(r.variableMonthly).toBe(29000);
    expect(r.living).toBe(132000);
    // Einnahmen: (9.000 + 150) ÷ 3 = 3.050 €
    expect(r.incomeAvg).toBe(305000);
    expect(r.freeSavings).toBe(173000);
    expect(r.emergencyTarget).toBe(396000);
    expect(r.monthsWithData).toBe(3);
  });

  it('Zeilen ergeben zusammen die Lebenshaltung und 100 %', () => {
    expect(r.rows.reduce((s, x) => s + x.avg, 0)).toBe(r.living);
    expect(r.rows.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1, 10);
    expect(r.rows.map((x) => [x.categoryId, x.avg])).toEqual([
      ['rent', 95000], ['groceries', 28000], [NO_CATEGORY_CONTRACT, 5000], ['leisure', 3000], [null, 1000],
    ]);
  });

  it('Trend gegenüber der Vorperiode', () => {
    const g = r.rows.find((x) => x.categoryId === 'groceries')!;
    expect(g.prevAvg).toBe(20000); // Vorperiode hat nur 3 Monate mit Lebensmitteln à 200 €
    expect(g.trend).toBeCloseTo(0.4, 10); // 280 vs. 200 €
    expect(r.rows.find((x) => x.categoryId === 'leisure')!.prevAvg).toBeNull(); // Vertrag → kein Trend
  });

  it('Monate nur mit Umbuchungen zählen nicht als Datenmonat', () => {
    const x = computeLiving({ txs: [tx('2026-11-02', -9000, 'groceries'), tx('2026-10-02', -50000, 'transfer')], categories: cats, fixedCosts: [], months: 3, emergencyFactor: 3, today });
    expect(x.monthsWithData).toBe(1);
    expect(x.variableMonthly).toBe(9000);
    expect(x.fewData).toBe(true);
  });

  it('Fenster wird auf 3–12 Monate begrenzt', () => {
    expect(computeLiving({ txs: [], categories: cats, fixedCosts: [], months: 1, emergencyFactor: 3, today }).window).toHaveLength(3);
    expect(computeLiving({ txs: [], categories: cats, fixedCosts: [], months: 24, emergencyFactor: 3, today }).window).toHaveLength(12);
  });

  it('ohne Daten alles 0 und keine Division durch 0', () => {
    const x = computeLiving({ txs: [], categories: cats, fixedCosts: [], months: 6, emergencyFactor: 3, today });
    expect([x.living, x.incomeAvg, x.freeSavings, x.emergencyTarget]).toEqual([0, 0, 0, 0]);
    expect(x.rows).toEqual([]);
  });
});

describe('Monatsflüsse und Sparquote', () => {
  it('Referenzmonat', () => {
    const txs = [
      tx('2026-11-01', 300000, 'salary'), tx('2026-11-02', -95000, 'rent'), tx('2026-11-03', -40000, 'groceries'),
      tx('2026-11-04', 5000, 'groceries'), tx('2026-11-05', -20000, 'saving'), tx('2026-11-06', -50000, 'transfer'),
      tx('2026-11-07', -10000, null), tx('2026-11-08', 7000, null), tx('2026-10-31', -99999, 'groceries'), tx('2026-12-01', -99999, 'groceries'),
    ];
    const f = monthFlows(txs, cats, '2026-11');
    // variabel: 400 − 50 + 100 = 450 €; positive unkategorisierte Buchung zählt nicht als Einnahme
    expect(f).toEqual({ income: 300000, fixed: 95000, variable: 45000, saving: 20000 });
    expect(savingsRate(f)).toBeCloseTo(160000 / 300000, 12); // 53,3 %
  });
  it('negative Sparquote bei Mehrausgaben', () => {
    expect(savingsRate({ income: 100000, fixed: 80000, variable: 40000, saving: 0 })).toBeCloseTo(-0.2, 12);
  });
});

describe('Prognose bis Monatsende – Referenzfall Februar', () => {
  // Heute 10.02.2027 → 28 Tage, 18 Resttage
  const today = '2027-02-10';
  const contracts = [
    fc({ name: 'Strom', amountCents: 5000, dueDay: 31, accountId: 'giro' }), // 31. → 28.02.
    fc({ name: 'Tagesgeld-Vertrag', amountCents: 7000, dueDay: 20, accountId: 'tg' }), // anderes Konto
    fc({ name: 'Handy', amountCents: 2000, dueDay: 15, accountId: 'giro' }),
    fc({ name: 'Altvertrag', amountCents: 9000, dueDay: 20, endDate: '2027-02-15' }), // endet vor Fälligkeit
    fc({ name: 'Quartal', amountCents: 30000, dueDay: 25, interval: 3, dueMonth: 2 }),
    fc({ name: 'Quartal anderer Monat', amountCents: 30000, dueDay: 25, interval: 3, dueMonth: 1 }),
    fc({ name: 'Gehalt', amountCents: 250000, dueDay: 27, direction: 'income', categoryId: 'salary' }),
    fc({ name: 'Miete', amountCents: 95000, dueDay: 1 }), // schon fällig gewesen
    fc({ name: 'Pausiert', amountCents: 1111, dueDay: 20, active: false }),
  ];
  const txs = [
    tx('2027-02-05', -4000, 'groceries'), tx('2027-02-12', -3000, 'groceries'), // Zukunft zählt nicht
    tx('2027-02-08', -1000, null), tx('2027-02-03', -5000, 'saving'), tx('2027-01-30', -8000, 'groceries'),
  ];
  const base = { today, startBalance: 100000, fixedCosts: contracts, accountIds: new Set(['giro']), txs, categories: cats };

  it('offene Posten, Resttage und Endstand', () => {
    const r = forecastMonthEnd({ ...base, variableMonthly: 28000 }); // 10 €/Tag
    expect(r.restDays).toBe(18);
    expect(r.pending.map((p) => [p.name, p.day, p.amount])).toEqual([
      ['Handy', 15, -2000], ['Quartal', 25, -30000], ['Gehalt', 27, 250000], ['Strom', 28, -5000],
    ]);
    expect(r.variableSpent).toBe(5000);
    expect(r.remainingVariable).toBe(18000); // min(10 € × 18, 280 € − 50 €)
    expect(r.pendingIncome).toBe(250000);
    expect(r.pendingExpenses).toBe(-37000);
    expect(r.endBalance).toBe(100000 + 250000 - 37000 - 18000);
  });

  it('variabler Rest durch bereits Ausgegebenes begrenzt', () => {
    const r = forecastMonthEnd({ ...base, variableMonthly: 13000 }); // Tagesrate 4,64 € × 18 = 83,57 €; Rest 130 − 50 = 80 €
    expect(r.remainingVariable).toBe(8000);
  });

  it('letzter Tag des Monats: nichts mehr offen', () => {
    const r = forecastMonthEnd({ ...base, today: '2027-02-28', variableMonthly: 28000 });
    expect(r.restDays).toBe(0);
    expect(r.remainingVariable).toBe(0);
    expect(r.pending).toEqual([]);
    expect(r.endBalance).toBe(100000);
  });
});

describe('12-Monats-Prognose', () => {
  it('Vertrag, der mitten im Monat vor der Fälligkeit endet, wird nicht mehr gebucht', () => {
    const r = forecastYear({ startMonth: '2027-01', startBalance: 0, categories: cats, variableMonthly: 0, plannedSavings: 0, months: 4,
      fixedCosts: [fc({ amountCents: 10000, dueDay: 20, endDate: '2027-03-15', categoryId: 'rent' })] });
    expect(r.rows.map((x) => x.fixed)).toEqual([10000, 10000, 0, 0]);
  });

  it('Kategorie-Typen: Sparen getrennt, Umbuchung ignoriert, Einnahmen nie „groß“', () => {
    const r = forecastYear({ startMonth: '2027-06', startBalance: 0, categories: cats, variableMonthly: 0, plannedSavings: 0, months: 1,
      fixedCosts: [
        fc({ amountCents: 20000, categoryId: 'saving' }),
        fc({ amountCents: 30000, categoryId: 'transfer' }),
        fc({ amountCents: 500000, direction: 'income', interval: 12, dueMonth: 6, name: 'Bonus' }),
        fc({ amountCents: 9999, interval: 12, dueMonth: 6, name: 'Klein' }), // unter 100 € → kein Hinweis
      ] });
    expect(r.rows[0]).toMatchObject({ income: 500000, fixed: 9999, saving: 20000, net: 500000 - 9999 - 20000 });
    expect(r.hints).toEqual([]);
  });

  it('Kontostand-Kette und Jahressummen stimmen für viele Verträge', () => {
    const contracts = [
      fc({ amountCents: 95000, categoryId: 'rent' }),
      fc({ amountCents: 30001, interval: 3, dueMonth: 2, categoryId: 'insurance' }),
      fc({ amountCents: 12345, interval: 6, dueMonth: 11, categoryId: 'subscriptions' }),
      fc({ amountCents: 60000, interval: 12, dueMonth: 3, categoryId: 'insurance' }),
      fc({ amountCents: 15000, categoryId: 'saving' }),
      fc({ amountCents: 310000, direction: 'income', categoryId: 'salary' }),
      fc({ amountCents: 120000, direction: 'income', interval: 12, dueMonth: 11 }),
    ];
    const r = forecastYear({ startMonth: '2027-05', startBalance: 123456, fixedCosts: contracts, categories: cats, variableMonthly: 70000, plannedSavings: 10000 });
    let running = 123456;
    for (const row of r.rows) {
      expect(row.net).toBe(row.income - row.fixed - row.saving - row.variable);
      running += row.net;
      expect(row.balance).toBe(running);
    }
    const sum = (k: 'income' | 'fixed' | 'saving') => r.rows.reduce((s, x) => s + x[k], 0);
    expect(sum('income')).toBe(310000 * 12 + 120000);
    expect(sum('fixed')).toBe(95000 * 12 + 30001 * 4 + 12345 * 2 + 60000);
    expect(sum('saving')).toBe(15000 * 12 + 10000 * 12);
  });
});

describe('Sparziele', () => {
  it('Monate bis zum Ziel', () => {
    expect(monthsUntil('2027-01-31', '2026-12-09')).toBe(1);
    expect(monthsUntil('2026-11-01', '2026-12-09')).toBe(1); // überfällig → sofort
    expect(monthsUntil('2031-12-01', '2026-12-09')).toBe(60);
  });
  it('Rate wird aufgerundet, damit das Ziel sicher erreicht wird', () => {
    expect(requiredMonthly(100001, 0, '2027-02-01', '2026-12-09')).toBe(50001);
    const rate = requiredMonthly(1000000, 123, '2028-07-01', '2026-12-09')!; // 19 Monate
    expect(rate * 19).toBeGreaterThanOrEqual(1000000 - 123);
    expect((rate - 1) * 19).toBeLessThan(1000000 - 123);
  });
});

describe('Vorabpauschale – Referenzwerte', () => {
  // 10.000 € Anfangswert, Basiszins 3,2 %: Basisertrag = 10.000 × 3,2 % × 0,7 = 224,00 €
  // Aktienfonds: 30 % Teilfreistellung → 156,80 € steuerpflichtig
  const base = { valueStart: 1_000_000, valueEnd: 1_100_000, distributions: 0, basiszins: 0.032, fundType: 'aktienfonds' as const, allowanceLeft: 0, churchRate: 0, tax: FALLBACK_CONFIG.tax };

  it('Kirchensteuer 9 %: ESt = 156,80 ÷ 4,09', () => {
    const r = estimateVorabpauschale({ ...base, churchRate: 0.09 });
    expect(r.abgeltung).toBe(3834); // 38,3374 €
    expect(r.soli).toBe(211); // 5,5 % von 38,3374 = 2,1086 €
    expect(r.church).toBe(345); // 9 % von 38,3374 = 3,4504 €
    expect(r.totalTax).toBe(4390);
  });

  it('Kirchensteuer 8 %: ESt = 156,80 ÷ 4,08', () => {
    const r = estimateVorabpauschale({ ...base, churchRate: 0.08 });
    expect([r.abgeltung, r.soli, r.church, r.totalTax]).toEqual([3843, 211, 307, 4361]);
  });

  it('teilweise genutzter Sparerpauschbetrag', () => {
    const r = estimateVorabpauschale({ ...base, allowanceLeft: 5000 });
    expect(r.allowanceUsed).toBe(5000);
    expect(r.taxableAfterAllowance).toBe(10680);
    expect([r.abgeltung, r.soli, r.totalTax]).toEqual([2670, 147, 2817]); // 26,70 € + 1,4685 €
  });

  it('sonstiger Fonds ohne Teilfreistellung', () => {
    const r = estimateVorabpauschale({ ...base, fundType: 'sonstige' });
    expect([r.teilfreistellung, r.taxable, r.totalTax]).toEqual([0, 22400, 5908]); // 56,00 + 3,08
  });

  it('Ausschüttungen und Wertentwicklung begrenzen die Vorabpauschale', () => {
    expect(estimateVorabpauschale({ ...base, distributions: 30000, valueEnd: 1_000_000 }).vorabpauschale).toBe(0); // Ausschüttung > Basisertrag
    expect(estimateVorabpauschale({ ...base, distributions: 15000, valueEnd: 990_000 }).vorabpauschale).toBe(0); // Zuwachs inkl. Ausschüttung 50 € < Ausschüttung
    expect(estimateVorabpauschale({ ...base, valueEnd: 1_005_000 }).vorabpauschale).toBe(5000);
    expect(estimateVorabpauschale({ ...base, valueStart: 0, valueEnd: 0 }).totalTax).toBe(0);
  });

  it('nie negative Steuer, Freibetrag nie größer als der steuerpflichtige Betrag', () => {
    const r = estimateVorabpauschale({ ...base, allowanceLeft: 9_999_999 });
    expect(r.allowanceUsed).toBe(15680);
    expect(r.totalTax).toBe(0);
    expect(estimateVorabpauschale({ ...base, allowanceLeft: -500 }).allowanceUsed).toBe(0);
  });
});

describe('Simulationen gegen geschlossene Formeln', () => {
  it('Entnahmeplan: Kapital nach 1 Jahr = Rentenformel (Entnahme am Monatsanfang)', () => {
    const C = 25_000_000, W = 100_000, rate = 0.03, r = rate / 12, q = Math.pow(1 + r, 12);
    const expected = C * q - W * (1 + r) * ((q - 1) / r);
    const res = withdrawalPlan({ capital: C, monthly: W, rate, inflation: 0, indexed: false });
    expect(Math.abs(res.points[1]!.capital - expected)).toBeLessThanOrEqual(1);
  });

  it('Entnahme mit Inflationsanpassung ohne Zins: 12 × 1.000 € + 11 Monate à 1.100 €', () => {
    const res = withdrawalPlan({ capital: 2_400_000, monthly: 100_000, rate: 0, inflation: 0.1, indexed: true });
    expect(res.months).toBe(23);
    expect(res.totalWithdrawn).toBe(2_400_000);
    expect(res.points.map((p) => [p.year, p.capital])).toEqual([[0, 2_400_000], [1, 1_200_000], [2, 0]]);
  });

  it('ohne Kapital ist sofort nichts zu entnehmen', () => {
    expect(withdrawalPlan({ capital: 0, monthly: 100_000, rate: 0.03, inflation: 0, indexed: false }).months).toBe(0);
    expect(withdrawalPlan({ capital: 100_000, monthly: 0, rate: 0, inflation: 0, indexed: false }).months).toBeNull();
  });

  it('Sparplan mit Dynamik und Zins = Jahr-für-Jahr-Formel', () => {
    const r = 0.06 / 12, q = Math.pow(1 + r, 12), f = (q - 1) / r;
    const y1 = 10000 * f;
    const y2 = y1 * q + 11000 * f;
    const pts = savingsPlan({ start: 0, monthly: 10000, years: 2, dynamic: 0.1, rate: 0.06, inflation: 0.02 });
    expect(pts[1]!.nominal).toBe(Math.round(y1));
    expect(pts[2]!.nominal).toBe(Math.round(y2));
    expect(pts[2]!.real).toBe(Math.round(y2 / 1.02 ** 2));
    expect(pts[0]).toEqual({ year: 0, nominal: 0, real: 0, contributions: 0 });
  });

  it('Zinseszins mit Einzahlung = Sparplanformel; Zinsen = Endwert − Einzahlungen', () => {
    const c = compound(500_000, 0.025, 7, 10_000);
    expect(c.end).toBe(Math.round(savingsPlanFormula(500_000, 10_000, 0.025, 7)));
    expect(Math.abs(c.interest - (c.end - 500_000 - 840_000))).toBeLessThanOrEqual(1);
    expect(compound(100_000, 0, 3).end).toBe(100_000);
  });

  it('Notgroschen-Rechner', () => {
    expect(emergencyPlan(150_000, 3, 500_000, 0)).toEqual({ target: 450_000, gap: 0, months: 0 });
    expect(emergencyPlan(150_000, 3, 100_000, 0)).toEqual({ target: 450_000, gap: 350_000, months: null });
    expect(emergencyPlan(150_000, 3, 100_000, 100_000)).toEqual({ target: 450_000, gap: 350_000, months: 4 });
  });
});

describe('Rebalancing', () => {
  it('Zielgewichte müssen nicht 100 ergeben', () => {
    const cur = { equity_etf: 700000, bond_etf: 50000, money_market: 250000 };
    expect(rebalance(cur, { equity_etf: 7, bond_etf: 1, money_market: 2 }, 100000).buys)
      .toEqual(rebalance(cur, { equity_etf: 70, bond_etf: 10, money_market: 20 }, 100000).buys);
  });
  it('Lücken proportional füllen, wenn die Rate nicht reicht', () => {
    // nachher 1.100.000: Ziel Anleihen 110.000 (Lücke 60.000), Geldmarkt 220.000 (Lücke 20.000) → 3:1
    const r = rebalance({ equity_etf: 800000, bond_etf: 50000, money_market: 200000 }, { equity_etf: 70, bond_etf: 10, money_market: 20 }, 50000);
    expect(r.buys).toEqual({ bond_etf: 37500, money_market: 12500 });
  });
  it('ohne Ziel oder ohne Rate keine Käufe', () => {
    expect(rebalance({ equity_etf: 1 }, {}, 1000).buys).toEqual({});
    expect(rebalance({ equity_etf: 1 }, { equity_etf: 100 }, 0).buys).toEqual({});
    expect(rebalance({ equity_etf: 1 }, { equity_etf: 100 }, -50).buys).toEqual({});
  });
});

describe('Vermögen und Kurse', () => {
  const market: MarketData = {
    updated: '2026-12-09T00:00:00Z',
    fx: { base: 'EUR', date: '2026-12-09', rates: { USD: 1.25, GBP: 0.8 } },
    quotes: {
      ABC: { price: 125, currency: 'usd', date: '2026-12-09', source: 'x' },
      ZERO: { price: 0, currency: 'EUR', date: '2026-12-09', source: 'x' },
      JPY: { price: 1000, currency: 'JPY', date: '2026-12-09', source: 'x' },
      LON: { price: 8, currency: 'GBP', date: '2026-12-09', source: 'x' },
    },
  };
  it('Umrechnung, Kleinschreibung, Leerzeichen im Symbol', () => {
    expect(priceFor(holding({ symbol: ' ABC ' }), market).cents).toBeCloseTo(10000, 8); // 125 USD ÷ 1,25
    expect(priceFor(holding({ symbol: 'LON' }), market).cents).toBeCloseTo(1000, 8); // 8 GBP ÷ 0,8
  });
  it('unbrauchbare Kurse fallen auf den manuellen Kurs zurück', () => {
    const manual = { cents: 4321, date: '2026-01-01' };
    expect(priceFor(holding({ symbol: 'ZERO', manualPrice: manual }), market)).toMatchObject({ cents: 4321, source: 'manual' });
    expect(priceFor(holding({ symbol: 'JPY', manualPrice: manual }), market)).toMatchObject({ cents: 4321, source: 'manual' });
    expect(priceFor(holding({ symbol: 'JPY' }), market).cents).toBeNull();
    expect(priceFor(holding({ symbol: 'ABC', manualPrice: { cents: 1, date: '2026-12-09' } }), market).source).toBe('market'); // gleiches Datum → Markt
  });
  it('Bruchstücke werden auf Cent gerundet; Aufteilung = Depotwert', () => {
    expect(holdingValue(holding({ symbol: 'X', quantity: 0.5, manualPrice: { cents: 10001, date: '2026-12-01' } }), market)).toBe(5001);
    const hs = [holding({ quantity: 3 }), holding({ symbol: 'LON', quantity: 2.5, assetClass: 'bond_etf' }), holding({ symbol: 'JPY', assetClass: 'gold' })];
    const alloc = allocation(hs, market);
    expect(alloc.equity_etf).toBe(30000);
    expect(alloc.bond_etf).toBe(2500);
    expect(alloc.gold).toBe(0); // fehlender Kurs zählt nicht
    expect(Object.values(alloc).reduce((a, b) => a + b, 0)).toBe(depotValue(hs, market));
  });
  it('Nettovermögen mit Schulden, archivierten Konten und Depot', () => {
    const d: AppData = emptyData();
    d.accounts = [acc('giro', 'giro'), acc('kk', 'kreditkarte'), acc('kredit', 'kredit'), acc('alt', 'tagesgeld', { archived: true })];
    d.balances.entries = [bal('giro', '2026-12-01', 200000), bal('kk', '2026-12-01', -50000), bal('kredit', '2026-12-01', -1_000_000), bal('alt', '2026-12-01', 999999)];
    d.holdings = [holding({ symbol: 'X', quantity: 2, manualPrice: { cents: 12345, date: '2026-12-01' } })];
    expect(netWorth(d, [], market)).toEqual({ assets: 224690, liabilities: -1_050_000, depot: 24690, netWorth: -825310 });
  });
});

describe('Notgroschen und Ziele', () => {
  const d: AppData = emptyData();
  d.accounts = [
    acc('tg', 'tagesgeld', { emergency: true }), acc('giro', 'giro'), acc('kk', 'kreditkarte', { emergency: true }),
    acc('alt', 'tagesgeld', { emergency: true, archived: true }), acc('fest', 'festgeld', { liquid: false }),
  ];
  d.balances.entries = [bal('tg', '2026-12-01', 300000), bal('giro', '2026-12-01', 100000), bal('kk', '2026-12-01', -20000), bal('alt', '2026-12-01', 50000), bal('fest', '2026-12-01', 70000)];
  const living = { living: 100000, emergencyTarget: 300000 } as LivingResult;
  const em = emergencyStatus(d, [], living);

  it('nur aktive Notgroschen-Konten, keine Schulden', () => {
    expect(em).toEqual({ target: 300000, current: 300000, progress: 1, liquid: 400000, reachMonths: 4, hasAccounts: true });
  });

  it('Zielstände: Notgroschen, Konto-verknüpft, manuell', () => {
    d.goals = [
      goal({ kind: 'emergency' }),
      goal({ accountId: 'fest', targetCents: 140000, targetDate: '2027-06-01' }),
      goal({ currentCents: 50000, targetCents: 40000 }),
      goal({ targetCents: 0 }),
    ];
    const v = goalViews(d, [], em, '2026-12-09');
    expect(v.map((x) => [x.target, x.current, x.progress, x.monthly])).toEqual([
      [300000, 300000, 1, 0],
      [140000, 70000, 0.5, Math.ceil(70000 / 6)],
      [40000, 50000, 1, 0],
      [0, 0, 0, 0],
    ]);
  });
});

describe('CSV-Import: Beträge und Salden', () => {
  const opts = { mapping: { date: 0, amount: null, debit: 1, credit: 2, counterparty: null, purpose: null, balance: 3, creditorId: null }, dateFormat: 'DD.MM.YYYY' as const, numberFormat: 'de' as const, invertSign: false };
  it('Soll/Haben mit und ohne Vorzeichen', () => {
    const { ok, errors } = extractRows([
      ['01.12.2026', '12,50', '', '100,00'],
      ['02.12.2026', '', '1.000,00', ''],
      ['03.12.2026', '-12,50', '', ''],
      ['04.12.2026', 'x', '', ''],
      ['31.11.2026', '1,00', '', ''],
    ], opts);
    expect(ok.map((r) => r.amount)).toEqual([-1250, 100000, -1250]);
    expect(ok[0]!.balance).toBe(10000);
    expect(errors).toEqual([{ line: 5, reason: 'Betrag nicht lesbar' }, { line: 6, reason: 'Datum nicht lesbar' }]);
  });
  it('Endsaldo: neueste Buchung, egal ob die Datei auf- oder absteigend sortiert ist', () => {
    const row = (date: string, balance: number) => ({ line: 0, date, amount: 0, counterparty: '', purpose: '', balance });
    expect(latestBalance([row('2026-12-03', 500), row('2026-12-03', 400), row('2026-12-02', 300)])).toEqual({ date: '2026-12-03', cents: 500 });
    expect(latestBalance([row('2026-12-02', 300), row('2026-12-03', 400), row('2026-12-03', 500)])).toEqual({ date: '2026-12-03', cents: 500 });
  });
});

describe('Wiederkehr-Erkennung → Fälligkeit', () => {
  const item = (date: string, amount: number) => ({ key: 'k', date, amount, categoryId: null, label: '' });
  it('Quartalszahlung im November wird in Feb/Mai/Aug/Nov fällig', () => {
    const [s] = detectRecurring(['2026-02-15', '2026-05-15', '2026-08-15', '2026-11-15'].map((d) => item(d, -30000)));
    expect(s).toMatchObject({ interval: 3, dueMonth: 2, dueDay: 15 });
    const f = fc({ interval: s!.interval, dueMonth: s!.dueMonth });
    expect([2, 5, 8, 11].every((m) => isDueInMonth(f, m))).toBe(true);
    expect([1, 3, 12].some((m) => isDueInMonth(f, m))).toBe(false);
  });
  it('Monatsende-Zahlungen mit wechselnder Monatslänge', () => {
    const [s] = detectRecurring(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30'].map((d) => item(d, -5000)));
    expect(s?.interval).toBe(1);
  });
});
