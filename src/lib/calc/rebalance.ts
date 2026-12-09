import type { AssetClass } from '../types';

export interface RebalanceResult {
  /** Kaufbeträge je Anlageklasse (Cent), Summe = Sparrate */
  buys: Partial<Record<AssetClass, number>>;
  /** Übergewichtungen nach den Käufen – nur zur Information, kein Verkaufsvorschlag */
  overweight: Partial<Record<AssetClass, number>>;
  totalAfter: number;
}

/**
 * Verteilt eine Sparrate so, dass sich die Aufteilung der Zielaufteilung nähert – nur Käufe.
 * target: Prozentwerte (Summe ideal 100).
 */
export function rebalance(current: Partial<Record<AssetClass, number>>, target: Partial<Record<AssetClass, number>>, contribution: number): RebalanceResult {
  const classes = [...new Set([...Object.keys(current), ...Object.keys(target)])] as AssetClass[];
  const tSum = classes.reduce((s, c) => s + Math.max(0, target[c] ?? 0), 0);
  const curTotal = classes.reduce((s, c) => s + (current[c] ?? 0), 0);
  const totalAfter = curTotal + Math.max(0, contribution);
  const buys: Partial<Record<AssetClass, number>> = {};
  if (tSum <= 0 || contribution <= 0) return { buys, overweight: overweightOf(classes, current, buys, target, tSum, totalAfter), totalAfter };

  const desired = (c: AssetClass) => (totalAfter * Math.max(0, target[c] ?? 0)) / tSum;
  const deficits = classes.map((c) => ({ c, d: Math.max(0, desired(c) - (current[c] ?? 0)) }));
  const dSum = deficits.reduce((s, x) => s + x.d, 0);
  let raw: { c: AssetClass; v: number }[];
  if (dSum <= 0) {
    raw = classes.map((c) => ({ c, v: (contribution * Math.max(0, target[c] ?? 0)) / tSum }));
  } else if (dSum <= contribution) {
    // Defizite vollständig füllen, Rest nach Zielgewichten
    const rest = contribution - dSum;
    raw = deficits.map(({ c, d }) => ({ c, v: d + (rest * Math.max(0, target[c] ?? 0)) / tSum }));
  } else {
    raw = deficits.map(({ c, d }) => ({ c, v: (contribution * d) / dSum }));
  }
  // Auf Cent runden, Rundungsrest dem größten Posten zuschlagen
  let assigned = 0;
  for (const { c, v } of raw) { const r = Math.floor(v); if (r > 0) { buys[c] = r; assigned += r; } }
  const residual = contribution - assigned;
  if (residual) {
    const top = raw.reduce((m, x) => (x.v > m.v ? x : m), raw[0]!);
    buys[top.c] = (buys[top.c] ?? 0) + residual;
  }
  return { buys, overweight: overweightOf(classes, current, buys, target, tSum, totalAfter), totalAfter };
}

function overweightOf(classes: AssetClass[], current: Partial<Record<AssetClass, number>>, buys: Partial<Record<AssetClass, number>>, target: Partial<Record<AssetClass, number>>, tSum: number, total: number) {
  const out: Partial<Record<AssetClass, number>> = {};
  if (tSum <= 0) return out;
  for (const c of classes) {
    const after = (current[c] ?? 0) + (buys[c] ?? 0);
    const diff = Math.round(after - (total * Math.max(0, target[c] ?? 0)) / tSum);
    if (diff > 100) out[c] = diff; // > 1 €
  }
  return out;
}
