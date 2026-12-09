import { daysBetween, todayIso } from './dates';

export interface MarketData {
  updated: string;
  fx: { base: 'EUR'; date: string; rates: Record<string, number> };
  quotes: Record<string, { price: number; currency: string; date: string; source: string }>;
}

export interface AppConfig {
  updated: string;
  tax: {
    basiszins: Record<string, number>;
    abgeltung: number;
    soli: number;
    sparerpauschbetrag: { single: number; joint: number };
    teilfreistellung: { aktienfonds: number; mischfonds: number; sonstige: number };
  };
  scenarios: { vorsichtig: number; mittel: number; optimistisch: number; inflation: number };
  notes: string;
}

export const FALLBACK_CONFIG: AppConfig = {
  updated: '2026-12-09',
  tax: {
    basiszins: { '2025': 0.0253, '2026': 0.032 },
    abgeltung: 0.25,
    soli: 0.055,
    sparerpauschbetrag: { single: 1000, joint: 2000 },
    teilfreistellung: { aktienfonds: 0.3, mischfonds: 0.15, sonstige: 0 },
  },
  scenarios: { vorsichtig: 0.02, mittel: 0.05, optimistisch: 0.07, inflation: 0.02 },
  notes: 'Rendite-Szenarien sind Annahmen, keine Prognosen.',
};

export const market = $state({
  data: null as MarketData | null,
  config: FALLBACK_CONFIG as AppConfig,
  loaded: false,
  error: '',
});

let started = false;

async function getJson<T>(file: string): Promise<T> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${file}`, { cache: 'no-cache', credentials: 'omit' });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as T;
}

export async function loadMarket(): Promise<void> {
  if (started) return;
  started = true;
  const [m, c] = await Promise.allSettled([getJson<MarketData>('market.json'), getJson<AppConfig>('config.json')]);
  if (m.status === 'fulfilled' && m.value?.fx?.rates) market.data = m.value;
  else market.error = 'Marktdaten konnten nicht geladen werden.';
  if (c.status === 'fulfilled' && c.value?.tax) market.config = { ...FALLBACK_CONFIG, ...c.value };
  market.loaded = true;
}

/** Alter der Marktdaten in Tagen (null, wenn unbekannt). */
export function marketAgeDays(data: MarketData | null, today = todayIso()): number | null {
  if (!data?.updated) return null;
  return daysBetween(data.updated.slice(0, 10), today);
}
