import { toHex, utf8 } from './encoding';

export async function hmacHex(macKey: CryptoKey, message: string): Promise<string> {
  const sig = await crypto.subtle.sign('HMAC', macKey, utf8(message));
  return toHex(new Uint8Array(sig));
}

/** Dokument-ID: erste 32 Hex-Zeichen von HMAC(macKey, "doc:" + logischer Name). */
export async function docIdFor(macKey: CryptoKey, logicalName: string): Promise<string> {
  return (await hmacHex(macKey, `doc:${logicalName}`)).slice(0, 32);
}

/** Normalisiert Rohtext für stabile Prüfwerte (Groß/Klein, Leerraum, Umlaute). */
export function normalizeText(s: string | null | undefined): string {
  return (s ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/\s+/g, ' ')
    .trim();
}
