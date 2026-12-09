import type { Account, BalanceEntry, FixedCost, Goal, Holding, Tx } from '../src/lib/types';

let n = 0;
const nextId = (p: string) => `${p}${++n}`;

export const tx = (date: string, amount: number, categoryId: string | null, accountId = 'giro'): Tx =>
  ({ id: nextId('t'), date, amount, accountId, categoryId, label: '', note: '' });

export const fc = (p: Partial<FixedCost> = {}): FixedCost => ({
  id: nextId('f'), name: 'Vertrag', amountCents: 0, direction: 'expense', interval: 1, dueDay: 1, dueMonth: 1,
  categoryId: null, accountId: null, endDate: null, noticePeriod: '', note: '', active: true, ...p,
});

export const acc = (id: string, type: Account['type'], p: Partial<Account> = {}): Account =>
  ({ id, name: id, type, emergency: false, liquid: true, interestRate: null, archived: false, ...p });

export const bal = (accountId: string, date: string, cents: number, id = nextId('b')): BalanceEntry =>
  ({ id, accountId, date, cents, source: 'manual' });

export const goal = (p: Partial<Goal> = {}): Goal =>
  ({ id: nextId('g'), name: 'Ziel', targetCents: 0, targetDate: null, currentCents: 0, accountId: null, kind: 'custom', ...p });

export const holding = (p: Partial<Holding> = {}): Holding => ({
  id: nextId('h'), name: 'ETF', symbol: 'ABC', assetClass: 'equity_etf', quantity: 1, costBasisCents: null,
  fundType: 'aktienfonds', distributing: false, manualPrice: null, valueAtYearStartCents: null, ...p,
});

/** Deterministischer Zufallsgenerator (Mulberry32) für reproduzierbare Eigenschaftstests. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    pick: <T>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)]!,
    bool: (p = 0.5) => next() < p,
  };
}

/** Geschützte Leerzeichen aus Intl-Ausgaben vereinheitlichen. */
export const nb = (s: string) => s.replace(/[  ]/g, ' ');
