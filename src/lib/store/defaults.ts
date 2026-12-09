import type { AppData, Category, Rule, Settings } from '../types';

export const PALETTE = [
  '#F59E0B', '#6B7280', '#A3A3A3', '#78716C', '#D97706', '#525252', '#9CA3AF', '#B45309',
  '#57534E', '#FCD34D', '#404040', '#D6D3D1', '#92400E', '#737373', '#FDE68A', '#262626',
];

const c = (id: string, name: string, type: Category['type'], color: string, icon: string): Category => ({ id, name, type, color, icon });

export function defaultCategories(): Category[] {
  return [
    c('salary', 'Gehalt', 'income', '#2F7D4F', 'income'),
    c('income-other', 'Sonstige Einnahmen', 'income', '#4ADE80', 'income'),
    c('rent', 'Miete/Wohnen', 'fixed', '#F59E0B', 'home'),
    c('utilities', 'Strom/Gas/Wasser', 'fixed', '#D97706', 'bolt'),
    c('internet', 'Internet/Telefon', 'fixed', '#B45309', 'phone'),
    c('insurance', 'Versicherungen', 'fixed', '#92400E', 'shield'),
    c('subscriptions', 'Abos & Mitgliedschaften', 'fixed', '#FCD34D', 'repeat'),
    c('loans', 'Kredite', 'fixed', '#78716C', 'bank'),
    c('mobility-fixed', 'Mobilität fix', 'fixed', '#57534E', 'car'),
    c('groceries', 'Lebensmittel', 'variable', '#525252', 'cart'),
    c('drugstore', 'Drogerie', 'variable', '#737373', 'drop'),
    c('restaurant', 'Restaurant & Café', 'variable', '#9CA3AF', 'cup'),
    c('mobility', 'Mobilität', 'variable', '#6B7280', 'train'),
    c('shopping', 'Shopping', 'variable', '#A3A3A3', 'bag'),
    c('leisure', 'Freizeit & Hobby', 'variable', '#404040', 'star'),
    c('travel', 'Reisen', 'variable', '#D6D3D1', 'plane'),
    c('health', 'Gesundheit', 'variable', '#8A8A85', 'heart'),
    c('gifts', 'Geschenke & Spenden', 'variable', '#FDE68A', 'gift'),
    c('cash', 'Bargeld', 'variable', '#262626', 'cash'),
    c('misc', 'Sonstiges', 'variable', '#B8B8B3', 'dots'),
    c('saving', 'Sparen/Investieren', 'saving', '#EA7A0A', 'piggy'),
    c('transfer', 'Umbuchung', 'transfer', '#C9C9C4', 'swap'),
  ];
}

const r = (n: number, keyword: string, categoryId: string, label: string): Rule => ({
  id: `default-${n}`, keyword, field: 'any', amountOp: null, amountCents: null, categoryId, label,
});

export function defaultRules(): Rule[] {
  let n = 0;
  const out: Rule[] = [];
  for (const k of ['REWE', 'EDEKA', 'ALDI', 'LIDL', 'PENNY', 'NETTO', 'KAUFLAND']) out.push(r(++n, k, 'groceries', 'Supermarkt'));
  for (const k of ['DM', 'ROSSMANN']) out.push(r(++n, k, 'drugstore', 'Drogerie'));
  out.push(r(++n, 'DB', 'mobility', 'Bahn'));
  for (const k of ['BVG', 'MVG', 'HVV']) out.push(r(++n, k, 'mobility', 'ÖPNV'));
  for (const k of ['NETFLIX', 'SPOTIFY', 'DISNEY', 'APPLE.COM/BILL']) out.push(r(++n, k, 'subscriptions', 'Streaming/Abo'));
  for (const k of ['LOHN', 'GEHALT', 'BEZUEGE']) out.push({ ...r(++n, k, 'salary', 'Gehalt'), amountOp: 'gt', amountCents: 0 });
  out.push({ ...r(++n, 'MIETE', 'rent', 'Miete'), amountOp: 'lt', amountCents: 0 });
  return out;
}

export function defaultSettings(): Settings {
  return {
    autoLockMinutes: 10,
    monthsWindow: 6,
    emergencyFactor: 3,
    targetAllocation: { equity_etf: 70, bond_etf: 10, money_market: 20 },
    checklist: {},
    employerBenefits: 'unknown',
    jointAssessment: false,
    churchTaxRate: 0,
    allowanceUsedCents: 0,
    dismissedSuggestions: [],
    scenarios: null,
    includeGoalsInForecast: true,
  };
}

export function emptyData(): AppData {
  return {
    settings: defaultSettings(),
    categories: [],
    rules: [],
    accounts: [],
    fixedCosts: [],
    budgets: { limits: {} },
    goals: [],
    holdings: [],
    balances: { entries: [], snapshots: [] },
    importProfiles: [],
    dedupe: { hashes: [] },
    suggestions: [],
    months: {},
  };
}

/** Erstbefüllung eines neuen Tresors. */
export function initialData(): AppData {
  const d = emptyData();
  d.categories = defaultCategories();
  d.rules = defaultRules();
  d.goals = [{ id: 'emergency', name: 'Notgroschen', targetCents: 0, targetDate: null, currentCents: 0, accountId: null, kind: 'emergency' }];
  return d;
}
