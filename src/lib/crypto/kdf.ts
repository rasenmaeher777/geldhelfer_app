import { utf8 } from './encoding';

export const PBKDF2_ITERATIONS = 600_000;

export interface KdfParams {
  name: 'PBKDF2';
  hash: 'SHA-256';
  iterations: number;
}

export const defaultKdf = (): KdfParams => ({ name: 'PBKDF2', hash: 'SHA-256', iterations: PBKDF2_ITERATIONS });

/** Leitet aus einem Geheimnis (Passphrase oder Wiederherstellungsbytes) einen KEK (AES-GCM-256) ab. */
export async function deriveKek(secret: string | Uint8Array<ArrayBuffer>, salt: Uint8Array<ArrayBuffer>, kdf: KdfParams): Promise<CryptoKey> {
  if (kdf.name !== 'PBKDF2' || kdf.hash !== 'SHA-256') throw new Error('Nicht unterstütztes KDF-Verfahren');
  if (!Number.isInteger(kdf.iterations) || kdf.iterations < 100_000) throw new Error('Unsichere KDF-Parameter');
  const material = typeof secret === 'string' ? utf8(secret.normalize('NFC')) : secret;
  const base = await crypto.subtle.importKey('raw', material, 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: kdf.iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export interface DerivedKeys {
  dataKey: CryptoKey;
  macKey: CryptoKey;
}

/** HKDF-SHA-256: aus dem Master-Secret werden dataKey (AES-GCM) und macKey (HMAC) abgeleitet. */
export async function deriveKeys(master: Uint8Array<ArrayBuffer>): Promise<DerivedKeys> {
  const ikm = await crypto.subtle.importKey('raw', master, 'HKDF', false, ['deriveKey']);
  const salt = utf8('geldhelfer/hkdf/v1');
  const dataKey = await crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt, info: utf8('geldhelfer data key v1') },
    ikm,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  const macKey = await crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt, info: utf8('geldhelfer mac key v1') },
    ikm,
    { name: 'HMAC', hash: 'SHA-256', length: 256 },
    false,
    ['sign'],
  );
  return { dataKey, macKey };
}
