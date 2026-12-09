import { accountBalance, balancesByAccount } from './calc/common';
import { forecastMonthEnd } from './calc/forecast';
import { requiredMonthly, type GoalView } from './calc/goals';
import { runAssistant } from './calc/assistant';
import type { EmergencyStatus } from './calc/summary';
import type { LivingResult } from './calc/livingCosts';
import { formatCents } from './money';
import type { AppData, Goal, Tx } from './types';

const fmt = (c: number) => formatCents(c, { whole: true });

export function goalCurrent(d: AppData, txs: Tx[], g: Goal, em: EmergencyStatus): number {
  if (g.kind === 'emergency') return em.current;
  if (g.accountId) return accountBalance(g.accountId, d.balances.entries, txs);
  return g.currentCents;
}

export function goalViews(d: AppData, txs: Tx[], em: EmergencyStatus, today: string): GoalView[] {
  return d.goals.map((g) => {
    const target = g.kind === 'emergency' ? em.target : g.targetCents;
    const current = goalCurrent(d, txs, g, em);
    return {
      goal: g,
      target,
      current,
      progress: target > 0 ? Math.max(0, Math.min(1, current / target)) : 0,
      monthly: requiredMonthly(target, current, g.targetDate, today),
    };
  });
}

export function giroAccounts(d: AppData) {
  return d.accounts.filter((a) => a.type === 'giro' && !a.archived);
}

export function monthEnd(d: AppData, txs: Tx[], living: LivingResult, today: string) {
  const giros = giroAccounts(d);
  const start = giros.reduce((s, a) => s + accountBalance(a.id, d.balances.entries, txs), 0);
  return forecastMonthEnd({
    today, startBalance: start, fixedCosts: d.fixedCosts, accountIds: new Set(giros.map((a) => a.id)),
    txs, categories: d.categories, variableMonthly: living.variableMonthly,
  });
}

export function assistantSteps(d: AppData, txs: Tx[], living: LivingResult, em: EmergencyStatus, today: string) {
  const views = goalViews(d, txs, em, today);
  return runAssistant({
    accounts: d.accounts,
    balances: balancesByAccount(d.accounts, d.balances.entries, txs),
    emergencyCurrent: em.current,
    emergencyTarget: em.target,
    livingKnown: living.living > 0,
    freeSavings: living.freeSavings,
    goals: views.map((v) => ({ goal: v.goal, remaining: v.target - v.current })),
    settings: d.settings,
    today,
    fmt,
  });
}
