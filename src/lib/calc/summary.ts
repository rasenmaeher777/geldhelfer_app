import type { AppData, Tx } from '../types';
import { accountBalance, isLiabilityAccount } from './common';
import { computeLiving, type LivingResult } from './livingCosts';

export function livingFor(d: AppData, txs: Tx[], today?: string): LivingResult {
  return computeLiving({ txs, categories: d.categories, fixedCosts: d.fixedCosts, months: d.settings.monthsWindow, emergencyFactor: d.settings.emergencyFactor, today });
}

export interface EmergencyStatus {
  target: number;
  current: number;
  progress: number;
  liquid: number;
  reachMonths: number | null;
  hasAccounts: boolean;
}

/** Notgroschen: Ziel = Faktor × Lebenshaltung; Stand = Summe der Notgroschen-Konten; Reichweite = liquides Vermögen ÷ Lebenshaltung. */
export function emergencyStatus(d: AppData, txs: Tx[], living: LivingResult): EmergencyStatus {
  let current = 0, liquid = 0;
  for (const a of d.accounts) {
    if (a.archived || isLiabilityAccount(a)) continue;
    const b = accountBalance(a.id, d.balances.entries, txs);
    if (a.emergency) current += b;
    if (a.liquid) liquid += b;
  }
  const target = living.emergencyTarget;
  return {
    target,
    current,
    progress: target > 0 ? Math.max(0, Math.min(1, current / target)) : 0,
    liquid,
    reachMonths: living.living > 0 ? liquid / living.living : null,
    hasAccounts: d.accounts.some((a) => a.emergency && !a.archived),
  };
}
