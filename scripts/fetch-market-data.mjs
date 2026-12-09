#!/usr/bin/env node
/**
 * Holt Wechselkurse (Frankfurter API, Fallback EZB) und Kurse (Alpha Vantage GLOBAL_QUOTE)
 * und schreibt public/data/market.json. Keine Abhängigkeiten, Node 22+.
 *
 * Umgebungsvariablen:
 *   WATCHLIST          kommagetrennte Symbole, optional mit Währung: "SYM1,SYM2.DE:EUR" (nur als GitHub-Secret, nie im Repo)
 *   ALPHA_VANTAGE_KEY  API-Key; ohne Key werden nur Wechselkurse aktualisiert
 *
 * Das Skript kennt keine Stückzahlen oder Beträge.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../public/data/market.json');
const MAX_SYMBOLS = 20;
const WAIT_MS = 13_000; // Free Tier: 5 Anfragen/Minute
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[market]', ...a);

async function fetchJson(url, timeoutMs = 20_000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers: { 'User-Agent': 'geldhelfer-market-script' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function loadPrevious() {
  try {
    return JSON.parse(await readFile(OUT, 'utf8'));
  } catch {
    return { updated: null, fx: { base: 'EUR', date: null, rates: {} }, quotes: {} };
  }
}

async function fetchFx() {
  try {
    const j = await fetchJson('https://api.frankfurter.dev/v1/latest?base=EUR');
    if (!j?.rates || typeof j.rates !== 'object') throw new Error('unerwartetes Format');
    log('Wechselkurse von Frankfurter:', Object.keys(j.rates).length);
    return { base: 'EUR', date: j.date, rates: j.rates };
  } catch (e) {
    log('Frankfurter fehlgeschlagen:', e.message, '→ Fallback EZB');
  }
  const res = await fetch('https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml', { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`EZB HTTP ${res.status}`);
  const xml = await res.text();
  const date = /time=['"](\d{4}-\d{2}-\d{2})['"]/.exec(xml)?.[1] ?? null;
  const rates = {};
  for (const m of xml.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"]/g)) rates[m[1]] = Number(m[2]);
  if (!Object.keys(rates).length) throw new Error('EZB: keine Kurse gefunden');
  log('Wechselkurse von der EZB:', Object.keys(rates).length);
  return { base: 'EUR', date, rates };
}

class RateLimitError extends Error {}

async function fetchQuote(symbol, key, currencyOverride) {
  const url = `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(symbol)}&apikey=${encodeURIComponent(key)}`;
  const j = await fetchJson(url);
  if (j?.Note || j?.Information) throw new RateLimitError(String(j.Note ?? j.Information).slice(0, 160));
  if (j?.['Error Message']) throw new Error('unbekanntes Symbol');
  const q = j?.['Global Quote'];
  const price = Number(q?.['05. price']);
  if (!q || !Number.isFinite(price) || price <= 0) throw new Error('kein Kurs');
  // GLOBAL_QUOTE liefert keine Währung; Börsenkürzel mit .DE/.F/.PA/.AS/.MI → EUR, sonst Standard USD
  const currency = /\.(DE|DEX|F|FRK|PA|AS|MI|BR|LS|MC|HE|VI|ETR|XETRA)$/i.test(symbol) ? 'EUR' : /\.L$|\.LON$/i.test(symbol) ? 'GBP' : 'USD';
  return { price, currency: currencyOverride || currency, date: q['07. latest trading day'] ?? new Date().toISOString().slice(0, 10), source: 'alphavantage' };
}

async function main() {
  const prev = await loadPrevious();
  const out = { updated: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'), fx: prev.fx ?? { base: 'EUR', date: null, rates: {} }, quotes: { ...(prev.quotes ?? {}) } };
  let changed = false;

  try {
    out.fx = await fetchFx();
    changed = true;
  } catch (e) {
    log('Wechselkurse nicht verfügbar, alte Werte bleiben:', e.message);
  }

  const key = process.env.ALPHA_VANTAGE_KEY?.trim();
  const symbols = (process.env.WATCHLIST ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!key) {
    log('Kein ALPHA_VANTAGE_KEY – nur Wechselkurse.');
  } else if (!symbols.length) {
    log('WATCHLIST leer – keine Kurse abgefragt.');
  } else {
    const list = symbols.slice(0, MAX_SYMBOLS);
    if (symbols.length > MAX_SYMBOLS) log(`Nur die ersten ${MAX_SYMBOLS} Symbole werden abgefragt.`);
    for (let i = 0; i < list.length; i++) {
      const [s, cur] = list[i].split(':').map((x) => x.trim());
      if (i > 0) await sleep(WAIT_MS);
      try {
        out.quotes[s] = await fetchQuote(s, key, cur?.toUpperCase());
        changed = true;
        log(`Kurs ${i + 1}/${list.length} aktualisiert`); // Symbol nicht loggen (Watchlist ist privat)
      } catch (e) {
        if (e instanceof RateLimitError) {
          log('API-Limit erreicht – Abbruch, bisherige Werte bleiben erhalten.');
          break;
        }
        log(`Kurs ${i + 1}/${list.length} fehlgeschlagen (${e.message}) – vorheriger Wert bleibt.`);
      }
    }
  }

  if (!changed && !prev.updated) throw new Error('Keine Daten verfügbar und keine vorherige market.json vorhanden.');
  if (!changed) { log('Keine neuen Daten – Datei bleibt unverändert.'); return; }
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(out, null, 2) + '\n');
  log('geschrieben:', OUT);
}

main().catch((e) => {
  console.error('[market] Fehler:', e.message);
  process.exit(1);
});
