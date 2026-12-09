import { toHex, randomBytes } from './crypto/encoding';

/** Zufällige, nicht sprechende ID (keine Struktur-Informationen). */
export function newId(): string {
  return toHex(randomBytes(9));
}
