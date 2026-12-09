/**
 * Erfundene Beispieldaten für den Demo-Modus (nur Entwicklungsserver) und die Layout-Tests.
 * Bewusst mit langen Namen, großen Beträgen und Grenzfällen, damit Darstellungsfehler auffallen.
 * Wird über import.meta.env.DEV nie in den Produktions-Build übernommen.
 */
import { addMonths, daysInMonth, monthOf, todayIso, type MonthKey } from '../dates';
import { initialData } from '../store/defaults';
import type { AppData, Tx } from '../types';

export function demoData(today = todayIso()): AppData {
  const d = initialData();
  const cm = monthOf(today);
  const day = Number(today.slice(8, 10));
  let n = 0;
  const id = (p: string) => `${p}-${++n}`;
  const date = (m: MonthKey, dd: number) => `${m}-${String(Math.min(dd, daysInMonth(m))).padStart(2, '0')}`;

  d.categories.push({ id: 'pets', name: 'Haustiere & Tierarztkosten inklusive Versicherung', type: 'variable', color: '#A16207', icon: 'heart' });

  d.accounts = [
    { id: 'giro', name: 'Girokonto', type: 'giro', emergency: false, liquid: true, interestRate: null, archived: false },
    { id: 'tg', name: 'Tagesgeld Notgroschen bei der Direktbank mit langem Namen', type: 'tagesgeld', emergency: true, liquid: true, interestRate: 0.0225, archived: false },
    { id: 'kk', name: 'Kreditkarte', type: 'kreditkarte', emergency: false, liquid: false, interestRate: null, archived: false },
    { id: 'fest', name: 'Festgeld 2 Jahre', type: 'festgeld', emergency: false, liquid: false, interestRate: 0.028, archived: false },
    { id: 'alt', name: 'Altes Konto', type: 'giro', emergency: false, liquid: true, interestRate: null, archived: true },
  ];

  const months: Tx[] = [];
  const push = (date: string, amount: number, categoryId: string | null, label: string, accountId = 'giro') =>
    months.push({ id: id('tx'), date, amount, accountId, categoryId, label, note: '' });

  for (let i = 6; i >= 0; i--) {
    const m = addMonths(cm, -i);
    const upTo = i === 0 ? day : 31;
    const add = (dd: number, amount: number, cat: string | null, label: string, acc = 'giro') => { if (dd <= upTo) push(date(m, dd), amount, cat, label, acc); };
    add(1, 412_345, 'salary', 'Gehalt');
    add(2, -125_000, 'rent', 'Miete');
    add(3, -9_800, 'utilities', 'Strom');
    add(4, -3_999, 'internet', 'Internet');
    add(5, -1_799, 'subscriptions', 'Streaming');
    add(6, -50_000, 'saving', 'ETF-Sparplan');
    add(6, -30_000, 'transfer', 'Übertrag Tagesgeld');
    add(7, 30_000, 'transfer', 'Übertrag Tagesgeld', 'tg');
    for (let w = 0; w < 4; w++) {
      add(3 + w * 7, -(8_000 + ((i * 7 + w * 13) % 9) * 1_000), 'groceries', 'Supermarkt');
      add(5 + w * 7, -(1_200 + ((i + w) % 5) * 300), 'restaurant', 'Café');
    }
    add(9, -2_350, 'drugstore', 'Drogerie');
    add(12, -4_900, 'mobility', 'Deutschlandticket');
    add(14, -(15_000 + i * 2_000), 'shopping', 'Online-Bestellung mit sehr langer Beschreibung zum Testen des Umbruchs');
    add(16, -6_500, 'pets', 'Tierarzt');
    add(18, -2_000, null, '');
    add(20, -3_450, 'leisure', 'Kino', 'kk');
    if (i === 3) add(22, -189_900, 'travel', 'Sommerurlaub');
    if (i === 2) add(10, 120_000, 'income-other', 'Steuererstattung');
    if (i === 1) add(11, 4_500, 'shopping', 'Rücksendung');
  }
  for (const t of months) (d.months[monthOf(t.date)] ??= []).push(t);
  for (const k of Object.keys(d.months)) d.months[k]!.sort((a, b) => (a.date < b.date ? 1 : -1));

  const start = addMonths(cm, -7);
  d.balances.entries = [
    { id: id('b'), accountId: 'giro', date: date(start, 28), cents: 248_765, source: 'manual' },
    { id: id('b'), accountId: 'tg', date: date(start, 28), cents: 1_150_000, source: 'manual' },
    { id: id('b'), accountId: 'kk', date: date(start, 28), cents: -48_500, source: 'manual' },
    { id: id('b'), accountId: 'fest', date: date(start, 28), cents: 2_000_000, source: 'manual' },
    { id: id('b'), accountId: 'alt', date: date(start, 28), cents: 10_000, source: 'manual' },
  ];
  d.balances.snapshots = Array.from({ length: 11 }, (_, i) => {
    const m = addMonths(cm, i - 11);
    const nw = 9_000_000 + i * 180_000 - (i === 6 ? 400_000 : 0);
    return { month: m, netWorthCents: nw, assetsCents: nw + 50_000, liabilitiesCents: -50_000, depotCents: 5_000_000 + i * 100_000, takenAt: `${m}-01T08:00:00.000Z` };
  });

  const nextYear = String(Number(cm.slice(0, 4)) + 1);
  d.fixedCosts = [
    { id: id('f'), name: 'Miete', amountCents: 125_000, direction: 'expense', interval: 1, dueDay: 2, dueMonth: 1, categoryId: 'rent', accountId: 'giro', endDate: null, noticePeriod: '3 Monate', note: '', active: true },
    { id: id('f'), name: 'Strom', amountCents: 9_800, direction: 'expense', interval: 1, dueDay: 3, dueMonth: 1, categoryId: 'utilities', accountId: 'giro', endDate: null, noticePeriod: '', note: '', active: true },
    { id: id('f'), name: 'Internet', amountCents: 3_999, direction: 'expense', interval: 1, dueDay: 4, dueMonth: 1, categoryId: 'internet', accountId: 'giro', endDate: `${nextYear}-06-30`, noticePeriod: '1 Monat', note: '', active: true },
    { id: id('f'), name: 'Haftpflicht- und Hausratversicherung (Kombitarif mit Glasbruch)', amountCents: 18_960, direction: 'expense', interval: 12, dueMonth: Number(addMonths(cm, 2).slice(5, 7)), dueDay: 15, categoryId: 'insurance', accountId: 'giro', endDate: null, noticePeriod: '', note: '', active: true },
    { id: id('f'), name: 'Kfz-Versicherung', amountCents: 21_000, direction: 'expense', interval: 3, dueMonth: Number(addMonths(cm, 1).slice(5, 7)), dueDay: 1, categoryId: 'mobility-fixed', accountId: 'giro', endDate: null, noticePeriod: '', note: '', active: true },
    { id: id('f'), name: 'Streaming', amountCents: 1_799, direction: 'expense', interval: 1, dueDay: 5, dueMonth: 1, categoryId: 'subscriptions', accountId: 'giro', endDate: null, noticePeriod: '', note: '', active: true },
    { id: id('f'), name: 'ETF-Sparplan', amountCents: 50_000, direction: 'expense', interval: 1, dueDay: 6, dueMonth: 1, categoryId: 'saving', accountId: 'giro', endDate: null, noticePeriod: '', note: '', active: true },
    { id: id('f'), name: 'Fitnessstudio (gekündigt)', amountCents: 2_990, direction: 'expense', interval: 1, dueDay: 1, dueMonth: 1, categoryId: 'leisure', accountId: 'giro', endDate: date(addMonths(cm, -2), 28), noticePeriod: '', note: '', active: true },
    { id: id('f'), name: 'Gehalt', amountCents: 412_345, direction: 'income', interval: 1, dueDay: 28, dueMonth: 1, categoryId: 'salary', accountId: 'giro', endDate: null, noticePeriod: '', note: '', active: true },
  ];
  d.suggestions = [
    { key: 'demo-cp-1', interval: 1, amountCents: 4_900, direction: 'expense', dueDay: 12, dueMonth: 1, categoryId: 'mobility', label: 'Deutschlandticket', accountId: 'giro', count: 6, lastDate: date(addMonths(cm, -1), 12) },
  ];

  d.budgets.limits = { groceries: 40_000, restaurant: 6_000, shopping: 10_000, pets: 0, rent: 125_000 };

  d.goals.push(
    { id: id('g'), name: 'Urlaub', targetCents: 300_000, targetDate: `${nextYear}-07-01`, currentCents: 120_000, accountId: null, kind: 'custom' },
    { id: id('g'), name: 'Neues Auto – Anzahlung für den Kombi in drei Jahren', targetCents: 1_500_000, targetDate: `${Number(nextYear) + 2}-03-01`, currentCents: 0, accountId: 'fest', kind: 'custom' },
  );

  d.holdings = [
    { id: id('h'), name: 'Aktien-ETF Welt (thesaurierend, sehr langer Fondsname)', symbol: 'DEMO1', assetClass: 'equity_etf', quantity: 412.5, costBasisCents: 3_900_000, fundType: 'aktienfonds', distributing: false, manualPrice: { cents: 10_234, date: today }, valueAtYearStartCents: 3_800_000 },
    { id: id('h'), name: 'Anleihen-ETF Euro', symbol: 'DEMO2', assetClass: 'bond_etf', quantity: 120, costBasisCents: 600_000, fundType: 'sonstige', distributing: true, manualPrice: { cents: 4_812, date: today }, valueAtYearStartCents: 590_000 },
    { id: id('h'), name: 'Geldmarkt-ETF', symbol: 'DEMO3', assetClass: 'money_market', quantity: 80, costBasisCents: 850_000, fundType: 'sonstige', distributing: false, manualPrice: { cents: 10_901, date: today }, valueAtYearStartCents: null },
    { id: id('h'), name: 'Position ohne Kurs', symbol: 'DEMO4', assetClass: 'gold', quantity: 3, costBasisCents: null, fundType: 'kein', distributing: false, manualPrice: null, valueAtYearStartCents: null },
  ];

  d.importProfiles = [{
    id: 'prof-1', name: 'Girokonto – CSV', accountId: 'giro', signature: 'buchungstag|betrag|verwendungszweck', delimiter: ';',
    mapping: { date: 0, amount: 1, debit: null, credit: null, counterparty: null, purpose: 2, balance: null, creditorId: null },
    dateFormat: 'DD.MM.YYYY', numberFormat: 'de', invertSign: false,
  }];
  d.rules.push({ id: 'r-long', keyword: 'TIERARZTPRAXIS', field: 'counterparty', amountOp: 'lt', amountCents: 0, categoryId: 'pets', label: 'Tierarzt' });
  d.settings.employerBenefits = 'yes';
  return d;
}
