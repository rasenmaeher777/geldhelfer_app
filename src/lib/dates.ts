export type MonthKey = string; // 'YYYY-MM'
export type IsoDate = string; // 'YYYY-MM-DD'
export type DateFormat = 'DD.MM.YYYY' | 'DD.MM.YY' | 'YYYY-MM-DD';

export const DATE_FORMATS: { value: DateFormat; label: string }[] = [
  { value: 'DD.MM.YYYY', label: 'TT.MM.JJJJ' },
  { value: 'DD.MM.YY', label: 'TT.MM.JJ' },
  { value: 'YYYY-MM-DD', label: 'JJJJ-MM-TT' },
];

const pad = (n: number, l = 2) => String(n).padStart(l, '0');

export function isoFromParts(y: number, m: number, d: number): IsoDate {
  return `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
}

export function todayIso(now = new Date()): IsoDate {
  return isoFromParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function monthOf(date: IsoDate): MonthKey {
  return date.slice(0, 7);
}

export function currentMonth(now = new Date()): MonthKey {
  return monthOf(todayIso(now));
}

export function parseMonth(m: MonthKey): { y: number; m: number } {
  return { y: Number(m.slice(0, 4)), m: Number(m.slice(5, 7)) };
}

export function addMonths(month: MonthKey, delta: number): MonthKey {
  const { y, m } = parseMonth(month);
  const idx = y * 12 + (m - 1) + delta;
  return `${pad(Math.floor(idx / 12), 4)}-${pad((idx % 12) + 1)}`;
}

export function monthDiff(a: MonthKey, b: MonthKey): number {
  const pa = parseMonth(a);
  const pb = parseMonth(b);
  return (pb.y - pa.y) * 12 + (pb.m - pa.m);
}

export function daysInMonth(month: MonthKey): number {
  const { y, m } = parseMonth(month);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function isValidDate(y: number, m: number, d: number): boolean {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false;
  if (m < 1 || m > 12 || d < 1) return false;
  return d <= daysInMonth(`${pad(y, 4)}-${pad(m)}`);
}

/** Parst ein Datum im angegebenen Format zu ISO (YYYY-MM-DD) oder null. */
export function parseDate(input: string, format: DateFormat): IsoDate | null {
  const s = input.trim();
  let y: number, m: number, d: number;
  if (format === 'YYYY-MM-DD') {
    const r = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
    if (!r) return null;
    [y, m, d] = [Number(r[1]), Number(r[2]), Number(r[3])];
  } else {
    const r = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/.exec(s);
    if (!r) return null;
    d = Number(r[1]); m = Number(r[2]); y = Number(r[3]);
    if (format === 'DD.MM.YY' || r[3]!.length === 2) {
      if (r[3]!.length !== 2) return null;
      y = y + (y >= 70 ? 1900 : 2000);
    } else if (r[3]!.length !== 4) return null;
  }
  return isValidDate(y, m, d) ? isoFromParts(y, m, d) : null;
}

/** Versucht das Datumsformat aus Beispielwerten zu erkennen. */
export function detectDateFormat(samples: string[]): DateFormat | null {
  const order: DateFormat[] = ['DD.MM.YYYY', 'YYYY-MM-DD', 'DD.MM.YY'];
  const vals = samples.map((s) => s.trim()).filter(Boolean);
  if (!vals.length) return null;
  for (const f of order) if (vals.every((v) => parseDate(v, f))) return f;
  return null;
}

const monthNames = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const monthShort = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

export function monthName(m: number): string { return monthNames[m - 1] ?? ''; }

export function formatMonth(month: MonthKey, short = false): string {
  const { y, m } = parseMonth(month);
  return short ? `${monthShort[m - 1]} ${String(y).slice(2)}` : `${monthNames[m - 1]} ${y}`;
}

export function formatDate(date: IsoDate, withYear = true): string {
  if (!date) return '';
  const [y, m, d] = date.split('-');
  return withYear ? `${d}.${m}.${y}` : `${d}.${m}.`;
}

/** Ganze Tage zwischen zwei ISO-Daten (b − a). */
export function daysBetween(a: IsoDate, b: IsoDate): number {
  const ta = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10));
  const tb = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10));
  return Math.round((tb - ta) / 86_400_000);
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const t = new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10) + days));
  return isoFromParts(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

/** Liste der Monate von a bis b (inklusive). */
export function monthRange(a: MonthKey, b: MonthKey): MonthKey[] {
  const out: MonthKey[] = [];
  for (let m = a; m <= b; m = addMonths(m, 1)) out.push(m);
  return out;
}
