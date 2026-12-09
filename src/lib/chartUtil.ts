import { formatCents } from './money';

/** Achsenbeschriftung in ganzen Euro (Werte in Cent). */
export const euroTick = (v: number | string) => formatCents(Number(v), { whole: true });

/** Kompakte Achsenbeschriftung (z. B. 12 T€). */
export function euroTickCompact(v: number | string): string {
  const e = Number(v) / 100;
  // Typografisches Minus wie in formatCents
  if (Math.abs(e) >= 1_000_000) return `${(e / 1_000_000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Mio. €`.replace('-', '−');
  if (Math.abs(e) >= 10_000) return `${(e / 1000).toLocaleString('de-DE', { maximumFractionDigits: 0 })} T€`.replace('-', '−');
  return formatCents(Number(v), { whole: true });
}
