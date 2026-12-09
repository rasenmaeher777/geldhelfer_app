import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeBytes, detectDelimiter, parseCsvBytes, parseCsvText } from '../src/lib/csv/parser';
import { detectMapping, detectNumberFormat, guessDateFormat, headerSignature } from '../src/lib/csv/detect';
import { categorize, counterpartyMessage, dedupeMessages, extractRows, findMisscaled, latestBalance } from '../src/lib/csv/importer';
import { containsKeyword, matchRule } from '../src/lib/csv/rules';
import { detectRecurring } from '../src/lib/csv/recurring';
import { defaultRules } from '../src/lib/store/defaults';
import { parseDate } from '../src/lib/dates';
import { parseAmount } from '../src/lib/money';
import { createVault } from '../src/lib/crypto/vault';
import { hmacHex } from '../src/lib/crypto/hmac';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url));

describe('Zahl- und Datumsformate', () => {
  it('deutsches Zahlformat', () => {
    expect(parseAmount('-1.234,56', 'de')).toBe(-123456);
    expect(parseAmount('1.234,56-', 'de')).toBe(-123456);
    expect(parseAmount('+12,5', 'de')).toBe(1250);
    expect(parseAmount('0,07', 'de')).toBe(7);
    expect(parseAmount('2.850,00 €', 'de')).toBe(285000);
    expect(parseAmount('1.234.567,89', 'de')).toBe(123456789);
    expect(parseAmount('12', 'de')).toBe(1200);
    expect(parseAmount('abc', 'de')).toBeNull();
    expect(parseAmount('1.23,4', 'de')).toBeNull();
  });
  it('englisches Zahlformat', () => {
    expect(parseAmount('-1,234.56', 'en')).toBe(-123456);
    expect(parseAmount('3.8', 'en')).toBe(380);
  });
  it('Datumsformate', () => {
    expect(parseDate('28.11.2026', 'DD.MM.YYYY')).toBe('2026-11-28');
    expect(parseDate('01.12.26', 'DD.MM.YY')).toBe('2026-12-01');
    expect(parseDate('2026-02-29', 'YYYY-MM-DD')).toBeNull();
    expect(parseDate('2028-02-29', 'YYYY-MM-DD')).toBe('2028-02-29');
    expect(parseDate('31.04.2026', 'DD.MM.YYYY')).toBeNull();
    expect(guessDateFormat(['01.12.26', '30.11.26'])).toBe('DD.MM.YY');
    expect(guessDateFormat(['2026-11-30'])).toBe('YYYY-MM-DD');
  });
});

describe('CSV-Parser', () => {
  it('Windows-1252 mit Umlauten und Präambel (ING-ähnlich)', () => {
    const p = parseCsvBytes(fixture('ing-praeambel-cp1252.csv'));
    expect(p.encoding).toBe('windows-1252');
    expect(p.delimiter).toBe(';');
    expect(p.preambleLines).toBe(12);
    expect(p.headers[2]).toBe('Auftraggeber/Empfänger');
    expect(p.rows).toHaveLength(8);
    expect(p.rows[1]![2]).toBe('Müller Bäckerei');
    const m = detectMapping(p.headers);
    expect(m).toMatchObject({ date: 0, counterparty: 2, purpose: 4, balance: 5, amount: 7 });
    const { ok, errors } = extractRows(p.rows, { mapping: m, dateFormat: 'DD.MM.YYYY', numberFormat: 'de', invertSign: false });
    expect(errors).toHaveLength(0);
    expect(ok[2]!.amount).toBe(285000);
    expect(ok[0]!.amount).toBe(-5432);
    expect(latestBalance(ok)).toEqual({ date: '2026-11-28', cents: 234567 });
  });

  it('UTF-8 mit BOM, Soll/Haben-Spalten, TT.MM.JJ', () => {
    const p = parseCsvBytes(fixture('soll-haben.csv'));
    expect(p.encoding).toBe('utf-8');
    expect(p.headers[0]).toBe('Buchungstag');
    const m = detectMapping(p.headers);
    expect(m.amount).toBeNull();
    expect(m.debit).toBe(4);
    expect(m.credit).toBe(5);
    expect(m.counterparty).toBe(2);
    const fmt = guessDateFormat(p.rows.map((r) => r[0]!));
    const { ok } = extractRows(p.rows, { mapping: m, dateFormat: fmt, numberFormat: 'de', invertSign: false });
    expect(ok.map((r) => r.amount)).toEqual([-8500, 120050, -1295]);
    expect(ok[0]!.date).toBe('2026-12-01');
  });

  it('Komma als Trennzeichen, englisches Zahlformat, Anführungszeichen', () => {
    const p = parseCsvBytes(fixture('komma-englisch.csv'));
    expect(p.delimiter).toBe(',');
    expect(p.rows[0]![1]).toBe('Cafe Beispiel, Inh. Erika');
    const nf = detectNumberFormat(p.rows.map((r) => r[3]!));
    expect(nf).toBe('en');
    const m = detectMapping(p.headers);
    const { ok } = extractRows(p.rows, { mapping: m, dateFormat: 'YYYY-MM-DD', numberFormat: nf, invertSign: false });
    expect(ok.map((r) => r.amount)).toEqual([-380, -123456, 250000]);
  });

  it('Semikolon vs. Komma vs. Tab erkennen', () => {
    expect(detectDelimiter(['a;b;c', '1,5;2;3'])).toBe(';');
    expect(detectDelimiter(['a,b,c', '1,2,3'])).toBe(',');
    expect(detectDelimiter(['a\tb\tc', '1,5\t2\t3'])).toBe('\t');
    const p = parseCsvText('Datum\tBetrag\tName\n01.01.2026\t-5,00\tTest');
    expect(p.delimiter).toBe('\t');
  });

  it('Vorzeichen umkehren', () => {
    const p = parseCsvText('Datum;Betrag\n01.01.2026;12,00');
    const { ok } = extractRows(p.rows, { mapping: detectMapping(p.headers), dateFormat: 'DD.MM.YYYY', numberFormat: 'de', invertSign: true });
    expect(ok[0]!.amount).toBe(-1200);
  });

  it('BOM wird entfernt', () => {
    const { text } = decodeBytes(new TextEncoder().encode('﻿Datum;Betrag'));
    expect(text.startsWith('Datum')).toBe(true);
  });

  it('Kopfzeilen-Signatur ist stabil', () => {
    expect(headerSignature(['Buchungstag', ' Betrag (EUR) '])).toBe('buchungstag|betrag (eur)');
  });
});

describe('Regeln', () => {
  const rules = defaultRules();
  it('Wortgrenzen', () => {
    expect(containsKeyword('Lastschrift DM-Drogerie Markt', 'DM')).toBe(true);
    expect(containsKeyword('ADMIRAL Versicherung', 'DM')).toBe(false);
    expect(containsKeyword('apple.com/bill 0800', 'APPLE.COM/BILL')).toBe(true);
    expect(containsKeyword('Bezüge 11/2026', 'BEZUEGE')).toBe(true);
  });
  it('erste passende Regel gewinnt, Betragsbedingung', () => {
    expect(matchRule(rules, { counterparty: 'REWE Markt', purpose: '', amount: -100 })?.categoryId).toBe('groceries');
    expect(matchRule(rules, { counterparty: 'Arbeitgeber', purpose: 'LOHN 11/2026', amount: 285000 })?.categoryId).toBe('salary');
    expect(matchRule(rules, { counterparty: 'Arbeitgeber', purpose: 'LOHN Rückforderung', amount: -1000 })).toBeNull();
    expect(matchRule(rules, { counterparty: 'Unbekannt', purpose: 'xyz', amount: -1 })).toBeNull();
  });
});

describe('Duplikat- und Wiederkehr-Erkennung', () => {
  it('Duplikate: gleicher Import ergibt gleiche Prüfwerte, gleiche Zeilen werden durchnummeriert', async () => {
    const { keys } = await createVault('test passphrase lang genug', { iterations: 100_000 });
    const p = parseCsvBytes(fixture('ing-praeambel-cp1252.csv'));
    const { ok } = extractRows(p.rows, { mapping: detectMapping(p.headers), dateFormat: 'DD.MM.YYYY', numberFormat: 'de', invertSign: false });
    const twice = [...ok, ok[0]!];
    const msgs = dedupeMessages('acc1', twice);
    expect(msgs[msgs.length - 1]).toMatch(/\|#2$/);
    const h1 = await Promise.all(dedupeMessages('acc1', ok).map((m) => hmacHex(keys.macKey, m)));
    const h2 = await Promise.all(dedupeMessages('acc1', ok).map((m) => hmacHex(keys.macKey, m)));
    expect(h1).toEqual(h2);
    expect(new Set(h1).size).toBe(ok.length);
    const other = await Promise.all(dedupeMessages('acc2', ok).map((m) => hmacHex(keys.macKey, m)));
    expect(other[0]).not.toBe(h1[0]);
  });

  it('erkennt monatliche Miete und Netflix, nicht Einzelkäufe', async () => {
    const { keys } = await createVault('test passphrase lang genug', { iterations: 100_000 });
    const p = parseCsvBytes(fixture('ing-praeambel-cp1252.csv'));
    const { ok } = extractRows(p.rows, { mapping: detectMapping(p.headers), dateFormat: 'DD.MM.YYYY', numberFormat: 'de', invertSign: false });
    const rules = defaultRules();
    const items = await Promise.all(ok.map(async (r) => ({
      key: await hmacHex(keys.macKey, counterpartyMessage(r)), date: r.date, amount: r.amount, ...categorize(rules, r),
    })));
    const s = detectRecurring(items);
    expect(s).toHaveLength(2);
    const rent = s.find((x) => x.amountCents === 95000)!;
    expect(rent).toMatchObject({ interval: 1, direction: 'expense', dueDay: 3, categoryId: 'rent', count: 3 });
    expect(s.find((x) => x.amountCents === 1399)).toMatchObject({ interval: 1, count: 2, categoryId: 'subscriptions' });
  });

  it('jährliche und quartalsweise Zahlungen, Betrag ±10 %', () => {
    const s = detectRecurring([
      { key: 'kfz', date: '2025-03-01', amount: -42000, categoryId: 'insurance', label: '' },
      { key: 'kfz', date: '2026-03-02', amount: -44000, categoryId: 'insurance', label: '' },
      { key: 'q', date: '2026-01-15', amount: -3000, categoryId: null, label: '' },
      { key: 'q', date: '2026-04-15', amount: -3000, categoryId: null, label: '' },
      { key: 'q', date: '2026-07-15', amount: -3000, categoryId: null, label: '' },
      { key: 'x', date: '2026-01-15', amount: -3000, categoryId: null, label: '' },
      { key: 'x', date: '2026-02-15', amount: -9000, categoryId: null, label: '' },
    ]);
    expect(s.find((x) => x.key === 'kfz')).toMatchObject({ interval: 12, dueMonth: 3 });
    expect(s.find((x) => x.key === 'q')).toMatchObject({ interval: 3, dueMonth: 1, dueDay: 15 });
    expect(s.find((x) => x.key === 'x')).toBeUndefined();
  });
});

describe('Beträge in Cent (z. B. "-254" = −2,54 €)', () => {
  it('parst ganze Cent-Werte', () => {
    expect(parseAmount('-254', 'cents')).toBe(-254);
    expect(parseAmount('254', 'cents')).toBe(254);
    expect(parseAmount('150000', 'cents')).toBe(150000);
    expect(parseAmount('254-', 'cents')).toBe(-254);
    expect(parseAmount('2,54', 'cents')).toBeNull();
  });
  it('erkennt Cent-Dateien am fehlenden Komma', () => {
    expect(detectNumberFormat(['-254', '-1999', '412345', ''])).toBe('cents');
    expect(detectNumberFormat(['-2,54', '-19,99', '4.123,45'])).toBe('de');
    expect(detectNumberFormat(['-2.54', '-19.99'])).toBe('en');
    expect(detectNumberFormat(['-254'])).toBe('de'); // ein einzelner Wert reicht nicht
  });
  it('liest eine Cent-CSV durchgehend richtig', () => {
    const p = parseCsvText('Buchungstag;Betrag;Verwendungszweck\n01.11.2026;-254;Bäcker\n02.11.2026;250000;Gehalt\n');
    const m = detectMapping(p.headers);
    const nf = detectNumberFormat(p.rows.map((r) => r[1]!));
    expect(nf).toBe('cents');
    const { ok } = extractRows(p.rows, { mapping: m, dateFormat: 'DD.MM.YYYY', numberFormat: nf, invertSign: false });
    expect(ok.map((r) => r.amount)).toEqual([-254, 250000]);
    expect(ok[0]!.amountRaw).toBe('-254');
  });
  it('findet früher 100-fach falsch importierte Buchungen', () => {
    const p = parseCsvText('Buchungstag;Betrag\n01.11.2026;-254\n01.11.2026;-254\n03.11.2026;-1000\n');
    const { ok } = extractRows(p.rows, { mapping: detectMapping(p.headers), dateFormat: 'DD.MM.YYYY', numberFormat: 'cents', invertSign: false });
    const existing = [
      { id: 'a', date: '2026-11-01', amount: -25400 },
      { id: 'b', date: '2026-11-01', amount: -25400 },
      { id: 'c', date: '2026-11-02', amount: -25400 }, // anderes Datum
      { id: 'd', date: '2026-11-03', amount: -1000 }, // richtiger Betrag, nicht anfassen
    ];
    expect(findMisscaled(ok, existing)).toEqual(['a', 'b']);
  });
});
