import type { MarketData } from '../market.svelte';
import { roundHalfAway } from '../money';
import type { AppData, AssetClass, Holding, NetWorthSnapshot, Tx } from '../types';
import { accountBalance } from './common';

export interface PriceInfo {
  /** Kurs je Stück in EUR-Cent (Bruchteile möglich) */
  cents: number | null;
  date: string | null;
  source: 'market' | 'manual' | null;
  currency?: string;
}

/** Kurs eines Wertpapiers in EUR: market.json (umgerechnet über Wechselkurse) oder manueller Kurs – der jüngere gewinnt. */
export function priceFor(h: Holding, market: MarketData | null): PriceInfo {
  const q = market?.quotes?.[h.symbol.trim()];
  let fromMarket: PriceInfo | null = null;
  if (q && Number.isFinite(q.price) && q.price > 0) {
    const cur = (q.currency || 'EUR').toUpperCase();
    const rate = cur === 'EUR' ? 1 : market?.fx?.rates?.[cur];
    if (rate && rate > 0) fromMarket = { cents: (q.price / rate) * 100, date: q.date, source: 'market', currency: cur };
  }
  const manual: PriceInfo | null = h.manualPrice ? { cents: h.manualPrice.cents, date: h.manualPrice.date, source: 'manual' } : null;
  if (fromMarket && manual) return (manual.date ?? '') > (fromMarket.date ?? '') ? manual : fromMarket;
  return fromMarket ?? manual ?? { cents: null, date: null, source: null };
}

export function holdingValue(h: Holding, market: MarketData | null): number | null {
  const p = priceFor(h, market);
  return p.cents == null ? null : roundHalfAway(h.quantity * p.cents);
}

export function depotValue(holdings: Holding[], market: MarketData | null): number {
  return holdings.reduce((s, h) => s + (holdingValue(h, market) ?? 0), 0);
}

export function allocation(holdings: Holding[], market: MarketData | null): Record<AssetClass, number> {
  const out: Record<AssetClass, number> = { equity_etf: 0, bond_etf: 0, money_market: 0, stock: 0, gold: 0, crypto: 0, other: 0 };
  for (const h of holdings) out[h.assetClass] += holdingValue(h, market) ?? 0;
  return out;
}

export interface NetWorth {
  assets: number;
  liabilities: number;
  depot: number;
  netWorth: number;
}

/** Nettovermögen = Summe aller Konten + Depotwert − Verbindlichkeiten. */
export function netWorth(d: AppData, txs: Tx[], market: MarketData | null): NetWorth {
  let assets = 0, liabilities = 0;
  for (const a of d.accounts) {
    if (a.archived) continue;
    const b = accountBalance(a.id, d.balances.entries, txs);
    // Negativer Saldo (Kredit, Kreditkarte, Dispo) = Verbindlichkeit, positiver = Vermögen
    if (b < 0) liabilities += b; else assets += b;
  }
  const depot = depotValue(d.holdings, market);
  return { assets: assets + depot, liabilities, depot, netWorth: assets + depot + liabilities };
}

export function makeSnapshot(d: AppData, txs: Tx[], market: MarketData | null, month: string): NetWorthSnapshot {
  const nw = netWorth(d, txs, market);
  return { month, netWorthCents: nw.netWorth, assetsCents: nw.assets, liabilitiesCents: nw.liabilities, depotCents: nw.depot, takenAt: new Date().toISOString() };
}
