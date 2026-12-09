import { isEncryptedDoc, isVaultMeta, type EncryptedDoc, type VaultMeta } from '../crypto/vault';
import type { RemoteStore } from './remote';

export interface BackupFile {
  format: 'geldhelfer-backup';
  v: 1;
  exportedAt: string;
  vault: VaultMeta;
  docs: Record<string, EncryptedDoc>;
}

/** Backup = alle verschlüsselten Dokumente + Vault-Metadaten. Ohne Passphrase/Wiederherstellungsschlüssel unlesbar. */
export async function createBackup(remote: RemoteStore): Promise<BackupFile> {
  const vault = await remote.loadVault();
  if (!vault) throw new Error('Kein Tresor vorhanden.');
  const docs = await remote.loadAllDocs();
  return { format: 'geldhelfer-backup', v: 1, exportedAt: new Date().toISOString(), vault, docs: Object.fromEntries(docs) };
}

export function parseBackup(text: string): BackupFile {
  let obj: unknown;
  try { obj = JSON.parse(text); } catch { throw new Error('Die Datei ist kein gültiges Geldhelfer-Backup.'); }
  const b = obj as BackupFile;
  if (!b || b.format !== 'geldhelfer-backup' || b.v !== 1 || !isVaultMeta(b.vault) || typeof b.docs !== 'object' || !b.docs) {
    throw new Error('Die Datei ist kein gültiges Geldhelfer-Backup.');
  }
  for (const [id, d] of Object.entries(b.docs)) {
    if (!/^[0-9a-f]{32}$/.test(id) || !isEncryptedDoc(d)) throw new Error('Das Backup enthält ungültige Einträge.');
  }
  return b;
}

export async function restoreBackup(remote: RemoteStore, backup: BackupFile): Promise<void> {
  await remote.replaceAll(backup.vault, new Map(Object.entries(backup.docs)));
}

export function backupFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `geldhelfer-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.geldhelfer-backup`;
}
