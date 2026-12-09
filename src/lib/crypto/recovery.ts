import { fromBase32, randomBytes, toBase32 } from './encoding';

export const RECOVERY_BYTES = 20;

/** Erzeugt 20 zufällige Bytes für den Wiederherstellungsschlüssel. */
export function generateRecoveryBytes(): Uint8Array<ArrayBuffer> {
  return randomBytes(RECOVERY_BYTES);
}

/** Anzeigeform: Base32 in 4er-Gruppen, z. B. "ABCD EFGH …" (32 Zeichen, 8 Gruppen). */
export function formatRecoveryKey(bytes: Uint8Array): string {
  return toBase32(bytes).match(/.{1,4}/g)!.join(' ');
}

/**
 * Liest einen eingegebenen Wiederherstellungsschlüssel. Leerzeichen/Bindestriche werden ignoriert,
 * häufige Verwechslungen (0→O, 1→I, 8→B) korrigiert.
 */
export function parseRecoveryKey(input: string): Uint8Array<ArrayBuffer> | null {
  const cleaned = input.toUpperCase().replace(/[\s-]/g, '').replace(/0/g, 'O').replace(/1/g, 'I').replace(/8/g, 'B');
  if (!/^[A-Z2-7]{32}$/.test(cleaned)) return null;
  const bytes = fromBase32(cleaned);
  return bytes.length === RECOVERY_BYTES ? bytes : null;
}

export interface Strength {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  hint: string;
}

const COMMON = ['passwort', 'password', '123456', 'qwertz', 'qwerty', 'geldhelfer', 'hallo', 'sommer', 'winter', 'abc123', 'letmein'];

/** Einfache, lokale Stärke-Einschätzung einer Passphrase (ohne Bibliothek). */
export function passphraseStrength(p: string): Strength {
  if (!p) return { score: 0, label: 'Leer', hint: 'Mindestens 12 Zeichen.' };
  let pool = 0;
  if (/[a-zäöüß]/.test(p)) pool += 30;
  if (/[A-ZÄÖÜ]/.test(p)) pool += 26;
  if (/\d/.test(p)) pool += 10;
  if (/[^A-Za-z0-9äöüÄÖÜß]/.test(p)) pool += 33;
  const unique = new Set(p).size;
  let bits = Math.log2(Math.max(pool, 2)) * Math.min(p.length, unique * 2);
  const lower = p.toLowerCase();
  if (COMMON.some((c) => lower.includes(c))) bits -= 20;
  if (/(.)\1{2,}/.test(p)) bits -= 10;
  const words = p.trim().split(/[\s\-_.]+/).filter((w) => w.length >= 3);
  if (words.length >= 4) bits = Math.max(bits, 60);
  let score: Strength['score'];
  if (p.length < 12) score = bits > 40 ? 1 : 0;
  else if (bits < 50) score = 1;
  else if (bits < 65) score = 2;
  else if (bits < 85) score = 3;
  else score = 4;
  const labels = ['Sehr schwach', 'Schwach', 'Mittel', 'Gut', 'Sehr gut'] as const;
  const hints = [
    'Zu kurz – mindestens 12 Zeichen.',
    'Länger machen oder mehrere zufällige Wörter verwenden.',
    'Brauchbar. Ein weiteres Wort macht sie deutlich stärker.',
    'Gute Passphrase.',
    'Sehr starke Passphrase.',
  ];
  return { score, label: labels[score], hint: hints[score] };
}
