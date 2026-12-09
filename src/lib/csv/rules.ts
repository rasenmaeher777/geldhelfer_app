import type { Rule } from '../types';

/** Normalisiert für die Regelsuche: Großbuchstaben, Umlaute transliteriert. */
export function normForRule(s: string): string {
  return s.toUpperCase()
    .replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/ß/g, 'SS')
    .replace(/\s+/g, ' ');
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Prüft, ob ein Suchwort als ganzes Wort (bzw. Wortfolge) im Text vorkommt.
 * Wortgrenzen verhindern Fehltreffer kurzer Wörter (z. B. „DM“ in „ADMIRAL“).
 */
export function containsKeyword(text: string, keyword: string): boolean {
  const k = normForRule(keyword.trim());
  if (!k) return false;
  const re = new RegExp(`(^|[^A-Z0-9])${esc(k)}($|[^A-Z0-9])`);
  return re.test(normForRule(text));
}

export interface RuleInput {
  counterparty: string;
  purpose: string;
  amount: number;
}

/** Erste passende Regel gewinnt. */
export function matchRule(rules: Rule[], input: RuleInput): Rule | null {
  for (const r of rules) {
    const hay = r.field === 'counterparty' ? input.counterparty : r.field === 'purpose' ? input.purpose : `${input.counterparty} ${input.purpose}`;
    if (!containsKeyword(hay, r.keyword)) continue;
    if (r.amountOp && r.amountCents != null) {
      if (r.amountOp === 'gt' && !(input.amount > r.amountCents)) continue;
      if (r.amountOp === 'lt' && !(input.amount < r.amountCents)) continue;
    }
    return r;
  }
  return null;
}
