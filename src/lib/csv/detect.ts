import { detectDateFormat, type DateFormat } from '../dates';
import type { NumberFormat } from '../money';
import type { ColumnMapping } from '../types';

/** Kopfzeilen normalisieren: klein, Umlaute → ae/oe/ue, Leerraum und Anführungszeichen bereinigen. */
export function normHeader(h: string): string {
  return h
    .toLowerCase()
    .replace(/["']/g, '')
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/\s*\/\s*/g, '/')
    .replace(/\s+/g, ' ')
    .trim();
}

type Matcher = string | RegExp;

export const SYNONYMS: Record<Exclude<keyof ColumnMapping, never>, Matcher[]> = {
  date: ['buchungstag', 'buchungsdatum', 'buchung', 'datum', 'wertstellung', 'valutadatum', 'valuta', 'date'],
  amount: ['betrag', 'umsatz', 'betrag (eur)', 'betrag (€)', 'amount', /^betrag\b/, /^umsatz\b/],
  debit: ['soll', /^soll\b/, 'ausgang'],
  credit: ['haben', /^haben\b/, 'eingang'],
  counterparty: [
    'auftraggeber/beguenstigter', 'beguenstigter/zahlungspflichtiger', 'auftraggeber/empfaenger', 'empfaenger/auftraggeber', 'name zahlungsbeteiligter',
    'zahlungsempfaenger*in', 'zahlungspflichtige*r', 'empfaenger', 'auftraggeber', 'beguenstigter', 'name', 'payee',
  ],
  purpose: ['verwendungszweck', 'vorgang/verwendungszweck', 'buchungstext', 'beschreibung', 'description'],
  balance: ['saldo', 'kontostand', 'saldo nach buchung', /^saldo\b/, /^kontostand\b/],
  creditorId: ['glaeubiger-id', 'glaeubiger id', 'glaeubiger-id/mandatsreferenz', 'glaeubiger', 'mandatsreferenz'],
};

function matches(h: string, m: Matcher): boolean {
  return typeof m === 'string' ? h === m : m.test(h);
}

const isDateHeader = (h: string) => SYNONYMS.date.some((m) => matches(h, m));
const isAmountHeader = (h: string) => [...SYNONYMS.amount, ...SYNONYMS.debit, ...SYNONYMS.credit].some((m) => matches(h, m));

/** Eine Zeile ist Kopfzeile, wenn sie ein Datums- und ein Betragsspalten-Schlüsselwort enthält. */
export function isHeaderCandidate(cells: string[]): boolean {
  const n = cells.map(normHeader);
  return n.some(isDateHeader) && n.some(isAmountHeader);
}

/** Ordnet Spalten über Synonyme zu (Priorität = Reihenfolge der Synonyme). */
export function detectMapping(headers: string[]): ColumnMapping {
  const n = headers.map(normHeader);
  const used = new Set<number>();
  const find = (field: keyof ColumnMapping): number | null => {
    for (const m of SYNONYMS[field]) {
      const idx = n.findIndex((h, i) => !used.has(i) && matches(h, m));
      if (idx >= 0) { used.add(idx); return idx; }
    }
    return null;
  };
  const date = find('date');
  const amount = find('amount');
  const debit = amount == null ? find('debit') : null;
  const credit = amount == null ? find('credit') : null;
  return {
    date: date ?? 0,
    amount,
    debit,
    credit,
    purpose: find('purpose'),
    counterparty: find('counterparty'),
    balance: find('balance'),
    creditorId: find('creditorId'),
  };
}

/** Signatur zur Wiedererkennung des Formats (normalisierte Kopfzeile). */
export function headerSignature(headers: string[]): string {
  return headers.map(normHeader).join('|');
}

/**
 * Rät das Zahlformat aus Beispielwerten. Enthält kein einziger Wert ein Komma oder einen Punkt
 * (z. B. "-254", "150000"), stehen die Beträge sehr wahrscheinlich in Cent.
 */
export function detectNumberFormat(samples: string[]): NumberFormat {
  const cleaned = samples.map((raw) => raw.replace(/[\s€A-Za-z"]/g, '')).filter((s) => /\d/.test(s));
  if (cleaned.length >= 2 && cleaned.every((s) => /^[-+−]?\d+[-+]?$/.test(s))) return 'cents';
  let de = 0, en = 0;
  for (const raw of samples) {
    const s = raw.replace(/[\s€A-Za-z]/g, '');
    if (/,\d{1,2}-?$/.test(s) || /^\-?\d{1,3}(\.\d{3})+$/.test(s)) de++;
    else if (/\.\d{1,2}-?$/.test(s) || /^\-?\d{1,3}(,\d{3})+$/.test(s)) en++;
  }
  return en > de ? 'en' : 'de';
}

export function guessDateFormat(samples: string[]): DateFormat {
  return detectDateFormat(samples) ?? 'DD.MM.YYYY';
}
