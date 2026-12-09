import type { EncryptedDoc, VaultMeta } from '../crypto/vault';

/** Abstraktion der entfernten Ablage – Firestore in der App, In-Memory in Tests. */
export interface RemoteStore {
  loadVault(): Promise<VaultMeta | null>;
  saveVault(meta: VaultMeta): Promise<void>;
  loadAllDocs(): Promise<Map<string, EncryptedDoc>>;
  saveDoc(id: string, doc: EncryptedDoc): Promise<void>;
  deleteDoc(id: string): Promise<void>;
  /** Ersetzt den gesamten Datenbestand (Backup-Import). */
  replaceAll(meta: VaultMeta, docs: Map<string, EncryptedDoc>): Promise<void>;
  deleteEverything(): Promise<void>;
}

export class MemoryRemote implements RemoteStore {
  vault: VaultMeta | null = null;
  docs = new Map<string, EncryptedDoc>();
  async loadVault() { return this.vault ? structuredClone(this.vault) : null; }
  async saveVault(meta: VaultMeta) { this.vault = structuredClone(meta); }
  async loadAllDocs() { return new Map([...this.docs].map(([k, v]) => [k, structuredClone(v)])); }
  async saveDoc(id: string, doc: EncryptedDoc) { this.docs.set(id, structuredClone(doc)); }
  async deleteDoc(id: string) { this.docs.delete(id); }
  async replaceAll(meta: VaultMeta, docs: Map<string, EncryptedDoc>) { this.vault = structuredClone(meta); this.docs = new Map(docs); }
  async deleteEverything() { this.vault = null; this.docs.clear(); }
}
