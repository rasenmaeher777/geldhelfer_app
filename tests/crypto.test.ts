import { describe, expect, it } from 'vitest';
import {
  changePassphrase, createVault, decryptDoc, encryptDoc, recoverAndSetPassphrase,
  regenerateRecoveryKey, unlockWithPassphrase, unlockWithRecovery, WrongSecretError,
} from '../src/lib/crypto/vault';
import { docIdFor, hmacHex } from '../src/lib/crypto/hmac';
import { formatRecoveryKey, parseRecoveryKey, passphraseStrength } from '../src/lib/crypto/recovery';
import { fromBase32, toBase32 } from '../src/lib/crypto/encoding';
import { MemoryRemote } from '../src/lib/store/remote';
import { Repository } from '../src/lib/store/repository';
import { createBackup, parseBackup, restoreBackup } from '../src/lib/store/backup';

const FAST = { iterations: 100_000 };
const PASS = 'korrekt pferd batterie heftklammer';

describe('Tresor', () => {
  it('erzeugt einen Tresor mit 600.000 PBKDF2-Iterationen und entsperrt ihn', async () => {
    const v = await createVault(PASS);
    expect(v.meta.kdf).toEqual({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600_000 });
    expect(v.recoveryKey).toMatch(/^([A-Z2-7]{4} ){7}[A-Z2-7]{4}$/);
    const keys = await unlockWithPassphrase(v.meta, PASS);
    const enc = await encryptDoc(v.keys.dataKey, 'abc', { hello: 'welt', n: 42 });
    expect(await decryptDoc(keys.dataKey, 'abc', enc)).toEqual({ hello: 'welt', n: 42 });
  });

  it('Ver-/Entschlüsseln-Roundtrip mit Unicode', async () => {
    const v = await createVault(PASS, FAST);
    const value = { label: 'Bäckerei Müller €', amount: -1234, list: [1, 2, 3] };
    const enc = await encryptDoc(v.keys.dataKey, 'doc1', value);
    expect(enc.ct).not.toContain('Müller');
    expect(Object.keys(enc).sort()).toEqual(['ct', 'iv', 'updatedAt', 'v']);
    expect(await decryptDoc(v.keys.dataKey, 'doc1', enc)).toEqual(value);
  });

  it('bindet Chiffretext an die Dokument-ID', async () => {
    const v = await createVault(PASS, FAST);
    const enc = await encryptDoc(v.keys.dataKey, 'doc1', { a: 1 });
    await expect(decryptDoc(v.keys.dataKey, 'doc2', enc)).rejects.toThrow();
  });

  it('falsche Passphrase schlägt fehl', async () => {
    const v = await createVault(PASS, FAST);
    await expect(unlockWithPassphrase(v.meta, 'falsche passphrase 123')).rejects.toBeInstanceOf(WrongSecretError);
  });

  it('Wiederherstellungsschlüssel entsperrt (auch klein geschrieben, ohne Leerzeichen)', async () => {
    const v = await createVault(PASS, FAST);
    const enc = await encryptDoc(v.keys.dataKey, 'x', { ok: true });
    const keys = await unlockWithRecovery(v.meta, v.recoveryKey.toLowerCase().replace(/ /g, ''));
    expect(await decryptDoc(keys.dataKey, 'x', enc)).toEqual({ ok: true });
    await expect(unlockWithRecovery(v.meta, 'AAAA AAAA AAAA AAAA AAAA AAAA AAAA AAAA')).rejects.toBeInstanceOf(WrongSecretError);
  });

  it('Passphrase-Wechsel erhält die Daten', async () => {
    const v = await createVault(PASS, FAST);
    const enc = await encryptDoc(v.keys.dataKey, 'x', { saldo: 100 });
    const meta2 = await changePassphrase(v.meta, PASS, 'eine ganz neue passphrase!');
    await expect(unlockWithPassphrase(meta2, PASS)).rejects.toBeInstanceOf(WrongSecretError);
    const keys = await unlockWithPassphrase(meta2, 'eine ganz neue passphrase!');
    expect(await decryptDoc(keys.dataKey, 'x', enc)).toEqual({ saldo: 100 });
    // Wiederherstellungsschlüssel bleibt gültig
    await expect(unlockWithRecovery(meta2, v.recoveryKey)).resolves.toBeTruthy();
  });

  it('Wiederherstellen setzt neue Passphrase', async () => {
    const v = await createVault(PASS, FAST);
    const enc = await encryptDoc(v.keys.dataKey, 'x', 7);
    const { meta } = await recoverAndSetPassphrase(v.meta, v.recoveryKey, 'neue passphrase nach verlust');
    const keys = await unlockWithPassphrase(meta, 'neue passphrase nach verlust');
    expect(await decryptDoc(keys.dataKey, 'x', enc)).toBe(7);
  });

  it('neuer Wiederherstellungsschlüssel macht den alten ungültig', async () => {
    const v = await createVault(PASS, FAST);
    const { meta, recoveryKey } = await regenerateRecoveryKey(v.meta, PASS);
    expect(recoveryKey).not.toBe(v.recoveryKey);
    await expect(unlockWithRecovery(meta, v.recoveryKey)).rejects.toBeInstanceOf(WrongSecretError);
    await expect(unlockWithRecovery(meta, recoveryKey)).resolves.toBeTruthy();
  });

  it('HMAC ist deterministisch und schlüsselabhängig', async () => {
    const v = await createVault(PASS, FAST);
    const keys = await unlockWithPassphrase(v.meta, PASS);
    expect(await hmacHex(v.keys.macKey, 'tx-2026-12')).toBe(await hmacHex(keys.macKey, 'tx-2026-12'));
    const other = await createVault(PASS, FAST);
    expect(await hmacHex(other.keys.macKey, 'tx-2026-12')).not.toBe(await hmacHex(v.keys.macKey, 'tx-2026-12'));
    const id = await docIdFor(v.keys.macKey, 'settings');
    expect(id).toMatch(/^[0-9a-f]{32}$/);
  });
});

describe('Wiederherstellungsschlüssel & Base32', () => {
  it('Base32-Roundtrip', () => {
    const bytes = new Uint8Array(20).map((_, i) => i * 13);
    expect(fromBase32(toBase32(bytes))).toEqual(bytes);
    expect(toBase32(new Uint8Array([102, 111, 111, 98, 97]))).toBe('MZXW6YTB');
  });
  it('Formatierung in 8 Vierergruppen und tolerantes Parsen', () => {
    const bytes = new Uint8Array(20).fill(255);
    const f = formatRecoveryKey(bytes);
    expect(f.split(' ')).toHaveLength(8);
    expect(parseRecoveryKey(f.toLowerCase())).toEqual(bytes);
    expect(parseRecoveryKey('zu kurz')).toBeNull();
  });
  it('Passphrasen-Stärke', () => {
    expect(passphraseStrength('kurz').score).toBe(0);
    expect(passphraseStrength('passwort1234').score).toBeLessThanOrEqual(1);
    expect(passphraseStrength(PASS).score).toBeGreaterThanOrEqual(3);
  });
});

describe('Verschlüsselte Ablage', () => {
  it('Firestore sieht nur iv/ct/updatedAt, IDs ohne Struktur', async () => {
    const v = await createVault(PASS, FAST);
    const remote = new MemoryRemote();
    await remote.saveVault(v.meta);
    const repo = new Repository(remote, v.keys);
    const { data, isNew } = await repo.loadAll();
    expect(isNew).toBe(true);
    data.months['2026-11'] = [{ id: 'a', date: '2026-11-03', amount: -4599, accountId: 'acc', categoryId: 'groceries', label: 'Supermarkt', note: '' }];
    await repo.saveAll(data);
    for (const [id, doc] of remote.docs) {
      expect(id).toMatch(/^[0-9a-f]{32}$/);
      expect(Object.keys(doc).sort()).toEqual(['ct', 'iv', 'updatedAt', 'v']);
      expect(doc.ct).not.toMatch(/Supermarkt|2026|groceries/);
    }
    const keys = await unlockWithPassphrase(v.meta, PASS);
    const { data: loaded } = await new Repository(remote, keys).loadAll();
    expect(loaded.months['2026-11']![0]!.amount).toBe(-4599);
    expect(loaded.categories.length).toBeGreaterThan(10);
  });

  it('Backup-Export/-Import', async () => {
    const v = await createVault(PASS, FAST);
    const remote = new MemoryRemote();
    await remote.saveVault(v.meta);
    const repo = new Repository(remote, v.keys);
    const { data } = await repo.loadAll();
    await repo.saveAll(data);
    const backup = await createBackup(remote);
    const text = JSON.stringify(backup);
    expect(text).not.toContain('Lebensmittel');
    const target = new MemoryRemote();
    await restoreBackup(target, parseBackup(text));
    const keys = await unlockWithPassphrase(target.vault!, PASS);
    const { data: restored } = await new Repository(target, keys).loadAll();
    expect(restored.categories).toEqual(data.categories);
    expect(() => parseBackup('{"format":"x"}')).toThrow();
  });
});
