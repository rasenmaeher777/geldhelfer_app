/**
 * Präzisionstests für Geldbeträge, Datumsrechnung und Achsenbeschriftung.
 * Alle Sollwerte sind von Hand nachgerechnet (nicht aus dem Code abgeleitet).
 */
import { describe, expect, it } from 'vitest';
import { centsToInput, eurosToCents, formatCents, formatNumber, formatPercent, mulCents, parseAmount, parseDecimal, roundHalfAway, sumCents } from '../src/lib/money';
import { addDays, addMonths, daysBetween, daysInMonth, detectDateFormat, formatDate, formatMonth, isValidDate, monthDiff, monthRange, parseDate, todayIso } from '../src/lib/dates';
import { windowMonths } from '../src/lib/calc/livingCosts';
import { euroTick, euroTickCompact } from '../src/lib/chartUtil';
import { nb } from './helpers';

describe('parseAmount – exakte Cent ohne Fließkommafehler', () => {
  it.each([
    ['1.234.567,89', 123456789],
    ['1234567,89', 123456789],
    ['0,1', 10],
    [',5', 50],
    ['12,', 1200],
    ['1.234', 123400],
    ['12,34 €', 1234],
    ['EUR -5,00', -500],
    ['5,00-', -500],
    ['5,00+', 500],
    ['(5,00)', -500],
    ['−7,50', -750],
    ['+12,00', 1200],
    ['  1 234,56  ', 123456],
    ['0,00', 0],
    ['-0,00', 0],
  ])('de: %s → %i Cent', (input, cents) => {
    expect(parseAmount(input, 'de')).toBe(cents);
  });

  it.each([
    ['12.34', 1234],
    ['1,234.5', 123450],
    ["1'234.50", 123450],
    ['-0.01', -1],
    ['1,234,567.89', 123456789],
  ])('en: %s → %i Cent', (input, cents) => {
    expect(parseAmount(input, 'en')).toBe(cents);
  });

  it('rundet mehr als zwei Nachkommastellen kaufmännisch (symmetrisch)', () => {
    expect(parseAmount('12,345', 'de')).toBe(1235);
    expect(parseAmount('12,344', 'de')).toBe(1234);
    expect(parseAmount('-12,345', 'de')).toBe(-1235);
    expect(parseAmount('0,995', 'de')).toBe(100);
    expect(parseAmount('-0,995', 'de')).toBe(-100);
  });

  it('liefert nie −0', () => {
    for (const s of ['-0,00', '-0,001', '(0,00)', '0,00-']) {
      const v = parseAmount(s, 'de');
      expect(v).toBe(0);
      expect(Object.is(v, -0)).toBe(false);
    }
  });

  it.each([[''], ['-'], ['abc'], ['1,2,3'], ['1.23'], ['12.3456,00'], ['1..234,00'], ['9007199254740993'], ['12,3a']])(
    'lehnt ungültige Eingabe ab: %s', (input) => {
      expect(parseAmount(input, 'de')).toBeNull();
    });

  it('null/undefined', () => {
    expect(parseAmount(null)).toBeNull();
    expect(parseAmount(undefined)).toBeNull();
  });

  it('Rundreise: Formatierung für Eingabefeld und wieder einlesen', () => {
    for (const c of [0, 1, 5, 99, 100, 123456, -123456, 100000000, -1]) {
      expect(parseAmount(centsToInput(c), 'de')).toBe(c);
    }
  });
});

describe('Rundung', () => {
  it('Fließkomma-Klassiker landen auf dem richtigen Cent', () => {
    expect(eurosToCents(0.1 + 0.2)).toBe(30);
    expect(eurosToCents(0.285)).toBe(29);
    expect(eurosToCents(1.005)).toBe(101);
    expect(eurosToCents(2.675)).toBe(268);
    expect(eurosToCents(-2.675)).toBe(-268);
    expect(eurosToCents(1234567.895)).toBe(123456790);
  });
  it('halb vom Nullpunkt weg', () => {
    expect([0.5, 1.5, 2.5, -0.5, -1.5, 0.49].map((x) => roundHalfAway(x))).toEqual([1, 2, 3, -1, -2, 0]);
    expect(Math.abs(roundHalfAway(-0.49))).toBe(0);
    expect(mulCents(333, 1 / 3)).toBe(111);
    expect(mulCents(1, 0.5)).toBe(1);
    expect(mulCents(-1, 0.5)).toBe(-1);
  });
  it('Summen bleiben ganzzahlig', () => {
    const many = Array.from({ length: 1000 }, () => 10); // 1000 × 0,10 €
    expect(sumCents(many)).toBe(10000);
    expect(Number.isInteger(sumCents([1, 2, 3]))).toBe(true);
  });
});

describe('Formatierung', () => {
  it('große, negative und ganze Beträge', () => {
    expect(nb(formatCents(123456789))).toBe('1.234.567,89 €');
    expect(nb(formatCents(-1))).toBe('−0,01 €');
    expect(nb(formatCents(150, { whole: true }))).toBe('2 €');
    expect(nb(formatCents(149, { whole: true }))).toBe('1 €');
    expect(nb(formatCents(-150, { whole: true }))).toBe('−2 €');
    expect(nb(formatCents(-40, { whole: true }))).toBe('0 €');
    expect(nb(formatCents(0, { signed: true }))).toBe('0,00 €');
    expect(nb(formatCents(-500, { signed: true }))).toBe('−5,00 €');
    expect(formatCents(-123)).not.toContain('-'); // echtes Minuszeichen statt Bindestrich
  });
  it('Prozent und Zahlen', () => {
    expect(nb(formatPercent(0))).toBe('0 %');
    expect(nb(formatPercent(1))).toBe('100 %');
    expect(nb(formatPercent(-0.125))).toBe('−12,5 %');
    expect(nb(formatPercent(-0.0001))).toBe('0 %');
    expect(nb(formatPercent(0.12345, 2))).toBe('12,35 %');
    expect(formatPercent(null)).toBe('–');
    expect(formatPercent(Number.NaN)).toBe('–');
    expect(formatPercent(Number.POSITIVE_INFINITY)).toBe('–');
    expect(formatNumber(1234.5678)).toBe('1.234,57');
  });
  it('Dezimalzahlen', () => {
    expect(parseDecimal('-2,5')).toBe(-2.5);
    expect(parseDecimal('0,07')).toBe(0.07);
    expect(parseDecimal('')).toBeNull();
    expect(parseDecimal('1,2,3')).toBeNull();
  });
  it('Achsenbeschriftung kompakt, mit echtem Minuszeichen', () => {
    expect(nb(euroTickCompact(1234500))).toBe('12 T€');
    expect(nb(euroTickCompact(250000000))).toBe('2,5 Mio. €');
    expect(nb(euroTickCompact(-1500000))).toBe('−15 T€');
    expect(nb(euroTickCompact(-250000000))).toBe('−2,5 Mio. €');
    expect(nb(euroTickCompact(50000))).toBe('500 €');
    expect(nb(euroTick('123456'))).toBe('1.235 €');
  });
});

describe('Datumsrechnung', () => {
  it('Schaltjahre', () => {
    expect(['1900-02', '2000-02', '2024-02', '2026-02', '2100-02'].map(daysInMonth)).toEqual([28, 29, 29, 28, 28]);
    expect(['2026-01', '2026-04', '2026-12'].map(daysInMonth)).toEqual([31, 30, 31]);
  });
  it('ungültige Daten werden abgelehnt', () => {
    expect(parseDate('31.02.2026', 'DD.MM.YYYY')).toBeNull();
    expect(parseDate('29.02.2027', 'DD.MM.YYYY')).toBeNull();
    expect(parseDate('00.01.2026', 'DD.MM.YYYY')).toBeNull();
    expect(parseDate('2026-13-01', 'YYYY-MM-DD')).toBeNull();
    expect(parseDate('01.01.26', 'DD.MM.YYYY')).toBeNull();
    expect(parseDate('01.01.2026', 'DD.MM.YY')).toBeNull();
    expect(isValidDate(2026, 4, 31)).toBe(false);
  });
  it('gültige Daten', () => {
    expect(parseDate('29.02.2028', 'DD.MM.YYYY')).toBe('2028-02-29');
    expect(parseDate('1.2.2026', 'DD.MM.YYYY')).toBe('2026-02-01');
    expect(parseDate('01-02-2026', 'DD.MM.YYYY')).toBe('2026-02-01');
    expect(parseDate('01.02.69', 'DD.MM.YY')).toBe('2069-02-01');
    expect(parseDate('01.02.70', 'DD.MM.YY')).toBe('1970-02-01');
    expect(parseDate(' 2026-1-5 ', 'YYYY-MM-DD')).toBe('2026-01-05');
  });
  it('Formaterkennung', () => {
    expect(detectDateFormat(['01.02.2026', '31.12.2026'])).toBe('DD.MM.YYYY');
    expect(detectDateFormat(['2026-01-02'])).toBe('YYYY-MM-DD');
    expect(detectDateFormat(['01.02.26'])).toBe('DD.MM.YY');
    expect(detectDateFormat(['01.02.2026', '2026-01-02'])).toBeNull();
    expect(detectDateFormat(['', '  '])).toBeNull();
  });
  it('Tage addieren über Monats-, Jahres- und Zeitumstellungsgrenzen', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30'); // Sommerzeit-Umstellung 29.03.
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26'); // Winterzeit 25.10.
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2026-01-31', 30)).toBe('2026-03-02');
  });
  it('Tage zwischen zwei Daten', () => {
    expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31);
    expect(daysBetween('2026-10-01', '2026-11-01')).toBe(31);
    expect(daysBetween('2027-01-01', '2026-01-01')).toBe(-365);
    expect(daysBetween('2028-01-01', '2029-01-01')).toBe(366);
    expect(daysBetween('2026-05-05', '2026-05-05')).toBe(0);
  });
  it('Monate addieren und vergleichen', () => {
    expect(addMonths('2026-01', -13)).toBe('2024-12');
    expect(addMonths('2026-12', 25)).toBe('2029-01');
    expect(addMonths('2026-05', 0)).toBe('2026-05');
    expect(monthDiff('2027-02', '2026-11')).toBe(-3);
    expect(monthRange('2026-11', '2027-02')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
    expect(monthRange('2026-03', '2026-02')).toEqual([]);
    for (let d = -40; d <= 40; d++) expect(monthDiff('2026-06', addMonths('2026-06', d))).toBe(d);
  });
  it('Auswertungsfenster über den Jahreswechsel', () => {
    expect(windowMonths(3, '2026-01-15')).toEqual(['2025-10', '2025-11', '2025-12']);
    expect(windowMonths(12, '2026-12-31')).toHaveLength(12);
    expect(windowMonths(12, '2026-12-31').at(-1)).toBe('2026-11');
  });
  it('Anzeigeformate', () => {
    expect(formatMonth('2027-03', true)).toBe('Mär 27');
    expect(formatMonth('2026-12')).toBe('Dezember 2026');
    expect(formatDate('2026-02-01')).toBe('01.02.2026');
    expect(formatDate('2026-02-01', false)).toBe('01.02.');
    expect(formatDate('')).toBe('');
    expect(todayIso(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
