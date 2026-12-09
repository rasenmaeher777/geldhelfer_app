import { daysBetween, todayIso } from './dates';

import { FALLBACK_CONFIG, type AppConfig, type MarketData } from './marketData';

export { FALLBACK_CONFIG, type AppConfig, type MarketData };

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
