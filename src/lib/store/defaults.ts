import type { AppData, Category, Rule, Settings } from '../types';

export const PALETTE = [
  '#F59E0B', '#3B82F6', '#22C55E', '#EC4899', '#8B5CF6', '#14B8A6', '#F97316', '#EF4444',
  '#06B6D4', '#A855F7', '#84CC16', '#E11D48', '#6366F1', '#0EA5E9', '#D946EF', '#64748B',
];

const c = (id: string, name: string, type: Category['type'], color: string, icon: string): Category => ({ id, name, type, color, icon });

export function defaultCategories(): Category[] {
  return [
    c('salary', 'Gehalt', 'income', '#16A34A', 'income'),
    c('income-other', 'Sonstige Einnahmen', 'income', '#4ADE80', 'income'),
    c('rent', 'Miete/Wohnen', 'fixed', '#F59E0B', 'home'),
    c('utilities', 'Strom/Gas/Wasser', 'fixed', '#EAB308', 'bolt'),
    c('internet', 'Internet/Telefon', 'fixed', '#06B6D4', 'phone'),
    c('insurance', 'Versicherungen', 'fixed', '#6366F1', 'shield'),
    c('subscriptions', 'Abos & Mitgliedschaften', 'fixed', '#A855F7', 'repeat'),
    c('loans', 'Kredite', 'fixed', '#64748B', 'bank'),
    c('mobility-fixed', 'Mobilität fix', 'fixed', '#0EA5E9', 'car'),
    c('groceries', 'Lebensmittel', 'variable', '#22C55E', 'cart'),
    c('drugstore', 'Drogerie', 'variable', '#EC4899', 'drop'),
    c('restaurant', 'Restaurant & Café', 'variable', '#F97316', 'cup'),
    c('mobility', 'Mobilität', 'variable', '#3B82F6', 'train'),
    c('shopping', 'Shopping', 'variable', '#E11D48', 'bag'),
    c('leisure', 'Freizeit & Hobby', 'variable', '#8B5CF6', 'star'),
    c('travel', 'Reisen', 'variable', '#14B8A6', 'plane'),
    c('health', 'Gesundheit', 'variable', '#EF4444', 'heart'),
    c('gifts', 'Geschenke & Spenden', 'variable', '#D946EF', 'gift'),
    c('cash', 'Bargeld', 'variable', '#78716C', 'cash'),
    c('misc', 'Sonstiges', 'variable', '#94A3B8', 'dots'),
    c('saving', 'Sparen/Investieren', 'saving', '#0D9488', 'piggy'),
    c('transfer', 'Umbuchung', 'transfer', '#CBD5E1', 'swap'),
  ];
}


/** Frühere, fast nur graue Standardfarben → neue, gut unterscheidbare Farben (nur unveränderte Standardfarben). */
const LEGACY_COLORS: Record<string, string> = {
  'salary': '#2F7D4F',
  'income-other': '#4ADE80',
  'rent': '#F59E0B',
  'utilities': '#D97706',
  'internet': '#B45309',
  'insurance': '#92400E',
  'subscriptions': '#FCD34D',
  'loans': '#78716C',
  'mobility-fixed': '#57534E',
  'groceries': '#525252',
  'drugstore': '#737373',
  'restaurant': '#9CA3AF',
  'mobility': '#6B7280',
  'shopping': '#A3A3A3',
  'leisure': '#404040',
  'travel': '#D6D3D1',
  'health': '#8A8A85',
  'gifts': '#FDE68A',
  'cash': '#262626',
  'misc': '#B8B8B3',
  'saving': '#EA7A0A',
  'transfer': '#C9C9C4',
};

export function migrateCategoryColors(categories: Category[]): boolean {
  const fresh = new Map(defaultCategories().map((x) => [x.id, x.color]));
  let changed = false;
  for (const cat of categories) {
    const legacy = LEGACY_COLORS[cat.id];
    const next = fresh.get(cat.id);
    if (legacy && next && cat.color.toUpperCase() === legacy.toUpperCase() && legacy.toUpperCase() !== next.toUpperCase()) { cat.color = next; changed = true; }
  }
  return changed;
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
