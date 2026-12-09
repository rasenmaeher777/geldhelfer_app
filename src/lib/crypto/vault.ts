import { fromBase64, fromUtf8, randomBytes, toBase64, utf8, wipe } from './encoding';
import { defaultKdf, deriveKek, deriveKeys, type DerivedKeys, type KdfParams } from './kdf';
import { formatRecoveryKey, generateRecoveryBytes, parseRecoveryKey } from './recovery';

export interface WrappedSecret {
  salt: string;
  iv: string;
  wrapped: string;
}

export interface VaultMeta {
  v: 1;
  kdf: KdfParams;
  pass: WrappedSecret;
  recovery: WrappedSecret;
  createdAt: string;
  updatedAt?: string;
}

export interface EncryptedDoc {
  v: 1;
  iv: string;
  ct: string;
  updatedAt: string;
}

export class WrongSecretError extends Error {
  constructor(message = 'Entsperren fehlgeschlagen') {
    super(message);
    this.name = 'WrongSecretError';
  }
}

const MASTER_BYTES = 32;
const AAD_PASS = utf8('geldhelfer/vault/v1/pass');
const AAD_RECOVERY = utf8('geldhelfer/vault/v1/recovery');
const docAad = (docId: string) => utf8(`geldhelfer/doc/v1/${docId}`);

async function wrap(secret: string | Uint8Array<ArrayBuffer>, master: Uint8Array<ArrayBuffer>, kdf: KdfParams, aad: Uint8Array<ArrayBuffer>): Promise<WrappedSecret> {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const kek = await deriveKek(secret, salt, kdf);
  const wrapped = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, kek, master));
  return { salt: toBase64(salt), iv: toBase64(iv), wrapped: toBase64(wrapped) };
}

async function unwrap(secret: string | Uint8Array<ArrayBuffer>, w: WrappedSecret, kdf: KdfParams, aad: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const kek = await deriveKek(secret, fromBase64(w.salt), kdf);
  try {
    const out = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(w.iv), additionalData: aad }, kek, fromBase64(w.wrapped)));
    if (out.length !== MASTER_BYTES) throw new Error('length');
    return out;
  } catch {
    throw new WrongSecretError();
  }
}

export interface CreatedVault {
  meta: VaultMeta;
  keys: DerivedKeys;
  /** Nur einmalig anzeigen – wird nirgends gespeichert. */
  recoveryKey: string;
}

/** Legt einen neuen Tresor an: zufälliges Master-Secret, doppelt eingewickelt. */
export async function createVault(passphrase: string, opts: { iterations?: number } = {}): Promise<CreatedVault> {
  const kdf = { ...defaultKdf(), ...(opts.iterations ? { iterations: opts.iterations } : {}) };
  const master = randomBytes(MASTER_BYTES);
  const recoveryBytes = generateRecoveryBytes();
  try {
    const [pass, recovery, keys] = await Promise.all([
      wrap(passphrase, master, kdf, AAD_PASS),
      wrap(recoveryBytes, master, kdf, AAD_RECOVERY),
      deriveKeys(master),
    ]);
    const now = new Date().toISOString();
    return { meta: { v: 1, kdf, pass, recovery, createdAt: now, updatedAt: now }, keys, recoveryKey: formatRecoveryKey(recoveryBytes) };
  } finally {
    wipe(master);
    wipe(recoveryBytes);
  }
}

export async function unlockWithPassphrase(meta: VaultMeta, passphrase: string): Promise<DerivedKeys> {
  const master = await unwrap(passphrase, meta.pass, meta.kdf, AAD_PASS);
  try { return await deriveKeys(master); } finally { wipe(master); }
}

function recoveryBytesOrThrow(recoveryKey: string): Uint8Array<ArrayBuffer> {
  const bytes = parseRecoveryKey(recoveryKey);
  if (!bytes) throw new WrongSecretError('Der Wiederherstellungsschlüssel hat nicht das richtige Format.');
  return bytes;
}

export async function unlockWithRecovery(meta: VaultMeta, recoveryKey: string): Promise<DerivedKeys> {
  const bytes = recoveryBytesOrThrow(recoveryKey);
  const master = await unwrap(bytes, meta.recovery, meta.kdf, AAD_RECOVERY);
  try { return await deriveKeys(master); } finally { wipe(master); wipe(bytes); }
}

/** Wiederherstellen: mit dem Wiederherstellungsschlüssel entsperren und eine neue Passphrase setzen. */
export async function recoverAndSetPassphrase(meta: VaultMeta, recoveryKey: string, newPassphrase: string): Promise<{ meta: VaultMeta; keys: DerivedKeys }> {
  const bytes = recoveryBytesOrThrow(recoveryKey);
  const master = await unwrap(bytes, meta.recovery, meta.kdf, AAD_RECOVERY);
  try {
    const kdf = defaultKdf().iterations > meta.kdf.iterations ? defaultKdf() : meta.kdf;
    const [pass, recovery, keys] = await Promise.all([
      wrap(newPassphrase, master, kdf, AAD_PASS),
      kdf === meta.kdf ? Promise.resolve(meta.recovery) : wrap(bytes, master, kdf, AAD_RECOVERY),
      deriveKeys(master),
    ]);
    return { meta: { ...meta, kdf, pass, recovery, updatedAt: new Date().toISOString() }, keys };
  } finally { wipe(master); wipe(bytes); }
}

/** Passphrase ändern: Master-Secret neu einwickeln, Daten bleiben unverändert. */
export async function changePassphrase(meta: VaultMeta, oldPassphrase: string, newPassphrase: string): Promise<VaultMeta> {
  const master = await unwrap(oldPassphrase, meta.pass, meta.kdf, AAD_PASS);
  try {
    const pass = await wrap(newPassphrase, master, meta.kdf, AAD_PASS);
    return { ...meta, pass, updatedAt: new Date().toISOString() };
  } finally { wipe(master); }
}

/** Neuen Wiederherstellungsschlüssel erzeugen (der alte wird damit ungültig). */
export async function regenerateRecoveryKey(meta: VaultMeta, passphrase: string): Promise<{ meta: VaultMeta; recoveryKey: string }> {
  const master = await unwrap(passphrase, meta.pass, meta.kdf, AAD_PASS);
  const bytes = generateRecoveryBytes();
  try {
    const recovery = await wrap(bytes, master, meta.kdf, AAD_RECOVERY);
    return { meta: { ...meta, recovery, updatedAt: new Date().toISOString() }, recoveryKey: formatRecoveryKey(bytes) };
  } finally { wipe(master); wipe(bytes); }
}

export async function encryptDoc(dataKey: CryptoKey, docId: string, value: unknown): Promise<EncryptedDoc> {
  const iv = randomBytes(12);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: docAad(docId) }, dataKey, utf8(JSON.stringify(value))));
  return { v: 1, iv: toBase64(iv), ct: toBase64(ct), updatedAt: new Date().toISOString() };
}

export async function decryptDoc<T = unknown>(dataKey: CryptoKey, docId: string, doc: EncryptedDoc): Promise<T> {
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(doc.iv), additionalData: docAad(docId) }, dataKey, fromBase64(doc.ct));
    return JSON.parse(fromUtf8(pt)) as T;
  } catch {
    throw new Error('Ein Dokument konnte nicht entschlüsselt werden (beschädigt oder falscher Schlüssel).');
  }
}

/** Prüft die Struktur eines aus Firestore/Backup gelesenen Vault-Dokuments. */
export function isVaultMeta(x: unknown): x is VaultMeta {
  const m = x as VaultMeta;
  const ws = (w: WrappedSecret) => !!w && typeof w.salt === 'string' && typeof w.iv === 'string' && typeof w.wrapped === 'string';
  return !!m && m.v === 1 && !!m.kdf && m.kdf.name === 'PBKDF2' && m.kdf.hash === 'SHA-256'
    && typeof m.kdf.iterations === 'number' && ws(m.pass) && ws(m.recovery) && typeof m.createdAt === 'string';
}

export function isEncryptedDoc(x: unknown): x is EncryptedDoc {
  const d = x as EncryptedDoc;
  return !!d && d.v === 1 && typeof d.iv === 'string' && typeof d.ct === 'string' && typeof d.updatedAt === 'string';
}
