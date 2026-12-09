/** Typen und Standardwerte für market.json / config.json (ohne Svelte-Runes, testbar). */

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
