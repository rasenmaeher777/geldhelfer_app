import type { DateFormat, IsoDate, MonthKey } from './dates';
import type { NumberFormat } from './money';

export type CategoryType = 'income' | 'fixed' | 'variable' | 'saving' | 'transfer';

export interface Category {
  id: string;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
}

export type RuleField = 'any' | 'counterparty' | 'purpose';

export interface Rule {
  id: string;
  /** Nur das vom Nutzer gewählte Suchwort, nie der Originaltext einer Buchung. */
  keyword: string;
  field: RuleField;
  amountOp: 'gt' | 'lt' | null;
  amountCents: number | null;
  categoryId: string;
  label: string;
}

export type AccountType = 'giro' | 'tagesgeld' | 'festgeld' | 'depot' | 'bargeld' | 'kreditkarte' | 'kredit' | 'sonstiges';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  emergency: boolean;
  liquid: boolean;
  /** Zinssatz p. a. als Dezimalzahl (0.025 = 2,5 %) */
  interestRate: number | null;
  archived: boolean;
}

export interface BalanceEntry {
  id: string;
  accountId: string;
  date: IsoDate;
  cents: number;
  source: 'manual' | 'csv';
}

export interface NetWorthSnapshot {
  month: MonthKey;
  netWorthCents: number;
  assetsCents: number;
  liabilitiesCents: number;
  depotCents: number;
  takenAt: string;
}

export interface BalancesDoc {
  entries: BalanceEntry[];
  snapshots: NetWorthSnapshot[];
}

export type Interval = 1 | 3 | 6 | 12;

export interface FixedCost {
  id: string;
  name: string;
  /** immer positiv; Richtung über direction */
  amountCents: number;
  direction: 'expense' | 'income';
  interval: Interval;
  /** Fälligkeitstag im Monat (1–31) */
  dueDay: number;
  /** Erster Fälligkeitsmonat im Jahr (1–12) – relevant für nicht-monatliche Intervalle */
  dueMonth: number;
  categoryId: string | null;
  accountId: string | null;
  endDate: IsoDate | null;
  noticePeriod: string;
  note: string;
  active: boolean;
  /** HMAC der Gegenpartei, falls aus einem Vorschlag übernommen (kein Klartext) */
  sourceKey?: string;
}

/** Vorschlag aus der Wiederkehr-Erkennung – enthält keinen Klartext der Gegenpartei. */
export interface FixedSuggestion {
  key: string;
  interval: Interval;
  amountCents: number;
  direction: 'expense' | 'income';
  dueDay: number;
  dueMonth: number;
  categoryId: string | null;
  label: string;
  accountId: string | null;
  count: number;
  lastDate: IsoDate;
}

export interface BudgetsDoc {
  limits: Record<string, number>;
}

export interface Goal {
  id: string;
  name: string;
  targetCents: number;
  targetDate: IsoDate | null;
  currentCents: number;
  accountId: string | null;
  kind: 'custom' | 'emergency';
}

export type AssetClass = 'equity_etf' | 'bond_etf' | 'money_market' | 'stock' | 'gold' | 'crypto' | 'other';
export type FundType = 'aktienfonds' | 'mischfonds' | 'sonstige' | 'kein';

export interface Holding {
  id: string;
  name: string;
  symbol: string;
  assetClass: AssetClass;
  quantity: number;
  costBasisCents: number | null;
  fundType: FundType;
  distributing: boolean;
  /** Manueller Kurs in EUR-Cent je Stück, falls market.json keinen Kurs liefert */
  manualPrice: { cents: number; date: IsoDate } | null;
  /** Wert zum Jahresanfang (für Vorabpauschale-Schätzung) */
  valueAtYearStartCents: number | null;
}

export interface ColumnMapping {
  date: number;
  amount: number | null;
  debit: number | null;
  credit: number | null;
  counterparty: number | null;
  purpose: number | null;
  balance: number | null;
  creditorId: number | null;
}

export interface ImportProfile {
  id: string;
  name: string;
  accountId: string;
  /** normalisierte Kopfzeile zur Wiedererkennung */
  signature: string;
  delimiter: string;
  mapping: ColumnMapping;
  dateFormat: DateFormat;
  numberFormat: NumberFormat;
  invertSign: boolean;
}

export interface DedupeDoc {
  hashes: string[];
}

export interface Tx {
  id: string;
  date: IsoDate;
  /** Cent, Ausgaben negativ */
  amount: number;
  accountId: string;
  categoryId: string | null;
  label: string;
  note: string;
  manual?: boolean;
}

export type ChecklistState = 'done' | 'na';

export interface Settings {
  autoLockMinutes: number;
  monthsWindow: number;
  emergencyFactor: number;
  targetAllocation: Partial<Record<AssetClass, number>>;
  checklist: Record<string, ChecklistState>;
  employerBenefits: 'unknown' | 'yes' | 'no';
  jointAssessment: boolean;
  churchTaxRate: 0 | 0.08 | 0.09;
  /** bereits durch Freistellungsaufträge genutzter Sparerpauschbetrag (Cent) */
  allowanceUsedCents: number;
  dismissedSuggestions: string[];
  scenarios: { vorsichtig: number; mittel: number; optimistisch: number; inflation: number } | null;
  includeGoalsInForecast: boolean;
}

export interface AppData {
  settings: Settings;
  categories: Category[];
  rules: Rule[];
  accounts: Account[];
  fixedCosts: FixedCost[];
  budgets: BudgetsDoc;
  goals: Goal[];
  holdings: Holding[];
  balances: BalancesDoc;
  importProfiles: ImportProfile[];
  dedupe: DedupeDoc;
  suggestions: FixedSuggestion[];
  months: Record<MonthKey, Tx[]>;
}

export const SINGLE_DOCS = [
  'settings', 'categories', 'rules', 'accounts', 'fixedCosts', 'budgets',
  'goals', 'holdings', 'balances', 'importProfiles', 'dedupe', 'suggestions',
] as const;
export type SingleDocName = (typeof SINGLE_DOCS)[number];

export const ACCOUNT_TYPES: { value: AccountType; label: string; liability?: boolean }[] = [
  { value: 'giro', label: 'Girokonto' },
  { value: 'tagesgeld', label: 'Tagesgeld' },
  { value: 'festgeld', label: 'Festgeld' },
  { value: 'depot', label: 'Depot (Verrechnung)' },
  { value: 'bargeld', label: 'Bargeld' },
  { value: 'kreditkarte', label: 'Kreditkarte', liability: true },
  { value: 'kredit', label: 'Kredit/Verbindlichkeit', liability: true },
  { value: 'sonstiges', label: 'Sonstiges' },
];

export const CATEGORY_TYPES: { value: CategoryType; label: string }[] = [
  { value: 'income', label: 'Einnahmen' },
  { value: 'fixed', label: 'Fixkosten' },
  { value: 'variable', label: 'Variable Ausgaben' },
  { value: 'saving', label: 'Sparen/Investieren' },
  { value: 'transfer', label: 'Transfer' },
];

export const ASSET_CLASSES: { value: AssetClass; label: string }[] = [
  { value: 'equity_etf', label: 'Aktien-ETF' },
  { value: 'bond_etf', label: 'Anleihen-ETF' },
  { value: 'money_market', label: 'Geldmarkt' },
  { value: 'stock', label: 'Einzelaktie' },
  { value: 'gold', label: 'Gold/Rohstoffe' },
  { value: 'crypto', label: 'Krypto' },
  { value: 'other', label: 'Sonstiges' },
];

export const FUND_TYPES: { value: FundType; label: string }[] = [
  { value: 'aktienfonds', label: 'Aktienfonds (≥ 51 % Aktien)' },
  { value: 'mischfonds', label: 'Mischfonds' },
  { value: 'sonstige', label: 'Sonstiger Fonds' },
  { value: 'kein', label: 'Kein Fonds' },
];

export const INTERVALS: { value: Interval; label: string }[] = [
  { value: 1, label: 'monatlich' },
  { value: 3, label: 'quartalsweise' },
  { value: 6, label: 'halbjährlich' },
  { value: 12, label: 'jährlich' },
];
