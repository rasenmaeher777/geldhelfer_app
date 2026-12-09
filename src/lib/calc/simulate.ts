/** Sparplan- und Entnahme-Simulationen. Beträge in Cent, Zinssätze als Dezimalzahl p. a. Monatliche Verzinsung mit r/12. */

export interface PlanInput {
  start: number;
  monthly: number;
  years: number;
  /** jährliche Erhöhung der Sparrate (0.02 = 2 %) */
  dynamic: number;
  rate: number;
  inflation: number;
}

export interface PlanPoint { year: number; nominal: number; real: number; contributions: number }

export function savingsPlan(i: PlanInput): PlanPoint[] {
  const r = i.rate / 12;
  let value = i.start;
  let contributions = i.start;
  let monthly = i.monthly;
  const out: PlanPoint[] = [{ year: 0, nominal: Math.round(value), real: Math.round(value), contributions: Math.round(contributions) }];
  for (let y = 1; y <= i.years; y++) {
    for (let m = 0; m < 12; m++) {
      value = value * (1 + r) + monthly; // Einzahlung am Monatsende
      contributions += monthly;
    }
    out.push({ year: y, nominal: Math.round(value), real: Math.round(value / Math.pow(1 + i.inflation, y)), contributions: Math.round(contributions) });
    monthly *= 1 + i.dynamic;
  }
  return out;
}

/** Endwert nach geschlossener Formel (ohne Dynamik) – zum Vergleich. */
export function savingsPlanFormula(start: number, monthly: number, rate: number, years: number): number {
  const r = rate / 12, n = years * 12;
  if (r === 0) return start + monthly * n;
  return start * Math.pow(1 + r, n) + monthly * ((Math.pow(1 + r, n) - 1) / r);
}

export interface WithdrawalInput {
  capital: number;
  monthly: number;
  rate: number;
  inflation: number;
  /** Entnahme jährlich um die Inflation erhöhen */
  indexed: boolean;
  maxYears?: number;
}

export interface WithdrawalResult {
  /** Monate, bis das Kapital aufgebraucht ist; null = reicht länger als maxYears */
  months: number | null;
  points: { year: number; capital: number }[];
  totalWithdrawn: number;
}

export function withdrawalPlan(i: WithdrawalInput): WithdrawalResult {
  const r = i.rate / 12;
  const maxMonths = (i.maxYears ?? 100) * 12;
  let cap = i.capital, w = i.monthly, total = 0;
  const points = [{ year: 0, capital: Math.round(Math.max(0, cap)) }];
  if (cap <= 0.5) return { months: 0, points, totalWithdrawn: 0 };
  for (let m = 1; m <= maxMonths; m++) {
    const take = Math.min(cap, w); // Entnahme am Monatsanfang
    cap -= take; total += take;
    cap *= 1 + r;
    if (m % 12 === 0) { points.push({ year: m / 12, capital: Math.round(cap) }); if (i.indexed) w *= 1 + i.inflation; }
    if (cap <= 0.5) {
      if (m % 12 !== 0) points.push({ year: Math.ceil(m / 12), capital: 0 });
      return { months: m, points, totalWithdrawn: Math.round(total) };
    }
  }
  return { months: null, points, totalWithdrawn: Math.round(total) };
}

export interface InterestResult { end: number; interest: number; points: { year: number; value: number }[] }

/** Zinseszins / Tagesgeld mit monatlicher Gutschrift und optionaler monatlicher Einzahlung. */
export function compound(capital: number, rate: number, years: number, monthly = 0): InterestResult {
  const r = rate / 12;
  let v = capital, paid = capital;
  const points = [{ year: 0, value: Math.round(v) }];
  for (let m = 1; m <= years * 12; m++) {
    v = v * (1 + r) + monthly;
    paid += monthly;
    if (m % 12 === 0) points.push({ year: m / 12, value: Math.round(v) });
  }
  return { end: Math.round(v), interest: Math.round(v - paid), points };
}

/** Notgroschen-Rechner: Ziel, Lücke, Monate bis zum Ziel. */
export function emergencyPlan(living: number, factor: number, current: number, monthly: number) {
  const target = Math.round(living * factor);
  const gap = Math.max(0, target - current);
  return { target, gap, months: gap === 0 ? 0 : monthly > 0 ? Math.ceil(gap / monthly) : null };
}
