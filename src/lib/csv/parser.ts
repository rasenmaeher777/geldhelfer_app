import Papa from 'papaparse';
import { isHeaderCandidate } from './detect';

export type CsvEncoding = 'utf-8' | 'windows-1252';

export interface ParsedCsv {
  encoding: CsvEncoding;
  delimiter: string;
  /** Anzahl übersprungener Präambel-Zeilen */
  preambleLines: number;
  headers: string[];
  rows: string[][];
}

/** UTF-8 (strikt) versuchen, sonst Windows-1252. BOM entfernen. */
export function decodeBytes(buf: ArrayBuffer | Uint8Array): { text: string; encoding: CsvEncoding } {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let text: string;
  let encoding: CsvEncoding = 'utf-8';
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder('windows-1252').decode(bytes);
    encoding = 'windows-1252';
  }
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  return { text, encoding };
}

const DELIMITERS = [';', ',', '\t'] as const;

/** Zählt ein Zeichen außerhalb von Anführungszeichen. */
function countOutsideQuotes(line: string, ch: string): number {
  let n = 0, q = false;
  for (const c of line) {
    if (c === '"') q = !q;
    else if (c === ch && !q) n++;
  }
  return n;
}

export function detectDelimiter(lines: string[]): string {
  const sample = lines.filter((l) => l.trim()).slice(0, 25);
  let best: string = ';', bestScore = -1;
  for (const d of DELIMITERS) {
    const counts = sample.map((l) => countOutsideQuotes(l, d));
    const max = Math.max(0, ...counts);
    if (max === 0) continue;
    // Häufigster Wert (Modus) × Anzahl Zeilen mit diesem Wert
    const freq = new Map<number, number>();
    for (const c of counts) if (c > 0) freq.set(c, (freq.get(c) ?? 0) + 1);
    const [mode, occ] = [...freq].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]!;
    const score = occ * 100 + mode;
    if (score > bestScore) { best = d; bestScore = score; }
  }
  return best;
}

/** Findet die Kopfzeile: erste Zeile mit Datums- und Betrags-Schlüsselwort. */
export function findHeaderLine(lines: string[]): { index: number; delimiter: string } | null {
  for (let i = 0; i < Math.min(lines.length, 60); i++) {
    const line = lines[i]!;
    for (const d of DELIMITERS) {
      if (!line.includes(d)) continue;
      const cells = Papa.parse<string[]>(line, { delimiter: d }).data[0] ?? [];
      if (cells.length >= 2 && isHeaderCandidate(cells)) return { index: i, delimiter: d };
    }
  }
  return null;
}

export class CsvError extends Error {}

export function parseCsvText(text: string, encoding: CsvEncoding = 'utf-8'): ParsedCsv {
  const lines = text.split(/\r\n|\n|\r/);
  const header = findHeaderLine(lines);
  const preambleLines = header?.index ?? 0;
  const body = lines.slice(preambleLines).join('\n');
  const delimiter = header?.delimiter ?? detectDelimiter(lines.slice(preambleLines));
  const res = Papa.parse<string[]>(body, { delimiter, skipEmptyLines: 'greedy' });
  const data = res.data.filter((r) => r.some((c) => c.trim() !== ''));
  if (data.length < 1) throw new CsvError('Die Datei enthält keine lesbaren Zeilen.');
  const headers = data[0]!.map((h) => h.trim());
  const rows = data.slice(1).filter((r) => r.length >= Math.min(2, headers.length));
  return { encoding, delimiter, preambleLines, headers, rows };
}

export function parseCsvBytes(buf: ArrayBuffer | Uint8Array): ParsedCsv {
  const { text, encoding } = decodeBytes(buf);
  return parseCsvText(text, encoding);
}
