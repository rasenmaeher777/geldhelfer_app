/** Geldbeträge werden durchgehend als ganze Cent (Integer) geführt. */
export type Cents = number;
/** de: 1.234,56 · en: 1,234.56 · cents: ganze Cent ohne Trennzeichen (-254 = −2,54 €) */
export type NumberFormat = 'de' | 'en' | 'cents';

export const NUMBER_FORMATS: { value: NumberFormat; label: string; example: string }[] = [
  { value: 'de', label: 'Deutsch (1.234,56)', example: '-2,54' },
  { value: 'en', label: 'Englisch (1,234.56)', example: '-2.54' },
  { value: 'cents', label: 'Cent ohne Komma (-254 = −2,54 €)', example: '-254' },
];

/** Kaufmännisch runden (halb vom Nullpunkt weg), symmetrisch für negative Werte. */
export function roundHalfAway(x: number): number {
  const r = Math.round(Math.abs(x) + Number.EPSILON * Math.abs(x));
  return x < 0 ? -r : r;
}

/** Cent × Faktor, gerundet auf ganze Cent. */
export function mulCents(cents: Cents, factor: number): Cents {
  return roundHalfAway(cents * factor);
}

/** Euro-Zahl (z. B. aus Berechnungen) in Cent umrechnen. */
export function eurosToCents(euros: number): Cents {
  return roundHalfAway(euros * 100);
}

export function centsToEuros(cents: Cents): number {
  return cents / 100;
}

export function sumCents(values: Iterable<Cents>): Cents {
  let s = 0;
  for (const v of values) s += v;
  return s;
}

/**
 * Parst einen Betrag als String exakt in Cent – ohne Fließkomma.
 * Unterstützt: "-1.234,56", "1.234,56-", "+12,00", "(12,00)", "12 €", "1,234.56", "EUR 3,5".
 * Gibt null zurück, wenn kein gültiger Betrag erkannt wird.
 */
export function parseAmount(input: string | null | undefined, format: NumberFormat = 'de'): Cents | null {
  if (input == null) return null;
  let s = String(input).replace(/[\s  ]/g, '').replace(/(EUR|€)/gi, '');
  if (!s) return null;
  let negative = false;
  if (s.startsWith('(') && s.endsWith(')')) { negative = true; s = s.slice(1, -1); }
  if (s.endsWith('-')) { negative = !negative; s = s.slice(0, -1); }
  else if (s.endsWith('+')) { s = s.slice(0, -1); }
  if (s.startsWith('-') || s.startsWith('−')) { negative = !negative; s = s.slice(1); }
  else if (s.startsWith('+')) { s = s.slice(1); }
  if (!s) return null;

  if (format === 'cents') {
    // Betrag steht in ganzen Cent: nur Ziffern erlaubt
    if (!/^\d+$/.test(s)) return null;
    const c = Number(s);
    if (!Number.isSafeInteger(c)) return null;
    return negative && c !== 0 ? -c : c;
  }

  const dec = format === 'de' ? ',' : '.';
  const grp = format === 'de' ? '.' : ',';
  if (!/^[0-9.,']+$/.test(s)) return null;
  s = s.replace(/'/g, '');

  let intPart: string;
  let fracPart = '';
  const decIdx = s.lastIndexOf(dec);
  if (decIdx >= 0) {
    intPart = s.slice(0, decIdx);
    fracPart = s.slice(decIdx + 1);
    if (fracPart.includes(grp) || fracPart.includes(dec)) return null;
  } else {
    intPart = s;
  }
  // Tausendertrennzeichen prüfen und entfernen
  if (intPart.includes(dec)) return null;
  if (intPart.includes(grp)) {
    const groups = intPart.split(grp);
    if (groups.slice(1).some((g) => g.length !== 3) || groups[0] === '') return null;
    intPart = groups.join('');
  }
  if (intPart === '') intPart = '0';
  if (!/^\d+$/.test(intPart) || (fracPart !== '' && !/^\d+$/.test(fracPart))) return null;
  if (fracPart.length > 2) {
    // mehr als 2 Nachkommastellen: auf Cent runden (z. B. Kursangaben)
    const extra = fracPart.slice(2);
    fracPart = fracPart.slice(0, 2);
    let cents = Number(intPart) * 100 + Number(fracPart);
    if (Number(extra[0]) >= 5) cents += 1;
    if (!Number.isSafeInteger(cents)) return null;
    return negative && cents !== 0 ? -cents : cents;
  }
  const cents = Number(intPart) * 100 + Number(fracPart.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents)) return null;
  return negative && cents !== 0 ? -cents : cents;
}

const eurFmt = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const eurFmt0 = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, minimumFractionDigits: 0 });
const numFmt2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export interface FormatOptions {
  /** Ganze Euro ohne Nachkommastellen */
  whole?: boolean;
  /** Pluszeichen bei positiven Werten anzeigen */
  signed?: boolean;
}

/** Formatiert Cent als Euro-Betrag in de-DE, z. B. "-1.234,56 €". */
export function formatCents(cents: Cents, opts: FormatOptions = {}): string {
  const fmt = opts.whole ? eurFmt0 : eurFmt;
  const value = opts.whole ? roundHalfAway(cents / 100) : cents / 100;
  const out = fmt.format(value === 0 ? 0 : value).replace('-', '−');
  return opts.signed && cents > 0 ? `+${out}` : out;
}

/** Betrag für ein Eingabefeld (ohne Währungssymbol), z. B. "1234,56". */
export function centsToInput(cents: Cents | null | undefined): string {
  if (cents == null) return '';
  return numFmt2.format(cents / 100).replace(/\./g, '');
}

const pctFmt = new Intl.NumberFormat('de-DE', { style: 'percent', minimumFractionDigits: 0, maximumFractionDigits: 1 });
export function formatPercent(ratio: number | null | undefined, digits?: number): string {
  if (ratio == null || !Number.isFinite(ratio)) return '–';
  const out = digits != null
    ? new Intl.NumberFormat('de-DE', { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(ratio)
    : pctFmt.format(ratio);
  // Typografisches Minus wie bei Geldbeträgen; „-0 %“ vermeiden
  return out.replace(/^-(0(,0+)?\s?%)$/, '$1').replace('-', '−');
}

export function formatNumber(n: number, digits = 2): string {
  return new Intl.NumberFormat('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: digits }).format(n);
}

/** Parst eine Dezimalzahl in deutschem Format (z. B. Prozent, Stückzahl). */
export function parseDecimal(input: string): number | null {
  const s = input.trim().replace(/\s/g, '').replace(/\./g, '').replace(',', '.');
  if (s === '' || !/^-?\d*(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
