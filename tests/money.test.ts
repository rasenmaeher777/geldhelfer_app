import { describe, expect, it } from 'vitest';
import { centsToInput, eurosToCents, formatCents, formatPercent, mulCents, parseDecimal, roundHalfAway } from '../src/lib/money';
import { addMonths, daysInMonth, formatMonth, monthDiff } from '../src/lib/dates';

const nb = (s: string) => s.replace(/ | /g, ' ');

describe('Geld-Utilities', () => {
  it('Rundung', () => {
    expect(roundHalfAway(2.5)).toBe(3);
    expect(roundHalfAway(-2.5)).toBe(-3);
    expect(roundHalfAway(1.005 * 100)).toBe(101);
    expect(mulCents(1999, 0.3)).toBe(600);
    expect(mulCents(-1001, 0.5)).toBe(-501);
    expect(eurosToCents(41.355)).toBe(4136);
  });
  it('Formatierung de-DE', () => {
    expect(nb(formatCents(-123456))).toBe('−1.234,56 €');
    expect(nb(formatCents(5))).toBe('0,05 €');
    expect(nb(formatCents(150000, { whole: true }))).toBe('1.500 €');
    expect(nb(formatCents(1000, { signed: true }))).toBe('+10,00 €');
    expect(nb(formatCents(0))).toBe('0,00 €');
    expect(centsToInput(123456)).toBe('1234,56');
    expect(nb(formatPercent(0.253))).toBe('25,3 %');
  });
  it('Dezimalzahlen parsen', () => {
    expect(parseDecimal('3,5')).toBe(3.5);
    expect(parseDecimal('1.000,25')).toBe(1000.25);
    expect(parseDecimal('x')).toBeNull();
  });
  it('Monatsrechnung', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(monthDiff('2026-11', '2027-02')).toBe(3);
    expect(daysInMonth('2028-02')).toBe(29);
    expect(formatMonth('2026-12')).toBe('Dezember 2026');
  });
});
