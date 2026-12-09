import { docIdFor, hmacHex } from '../crypto/hmac';
import type { DerivedKeys } from '../crypto/kdf';
import { decryptDoc, encryptDoc } from '../crypto/vault';
import type { MonthKey } from '../dates';
import type { AppData, SingleDocName, Tx } from '../types';
import { SINGLE_DOCS } from '../types';
import { emptyData, initialData } from './defaults';
import type { RemoteStore } from './remote';

interface IndexDoc { months: MonthKey[] }

export const txDocName = (month: MonthKey) => `tx-${month}`;

/**
 * Verschlüsselte Ablage: jedes logische Dokument wird mit AES-GCM verschlüsselt
 * und unter einer HMAC-abgeleiteten ID gespeichert. Der Server sieht nur iv/ct/updatedAt.
 */
export class Repository {
  private ids = new Map<string, string>();
  private queues = new Map<string, Promise<void>>();

  constructor(private remote: RemoteStore, private keys: DerivedKeys) {}

  /** HMAC-Prüfwert (hex) – z. B. für Duplikatschutz, ohne den Klartext zu speichern. */
  mac(message: string): Promise<string> {
    return hmacHex(this.keys.macKey, message);
  }

  async idFor(name: string): Promise<string> {
    let id = this.ids.get(name);
    if (!id) {
      id = await docIdFor(this.keys.macKey, name);
      this.ids.set(name, id);
    }
    return id;
  }

  private async read<T>(all: Map<string, import('../crypto/vault').EncryptedDoc>, name: string): Promise<T | undefined> {
    const id = await this.idFor(name);
    const doc = all.get(id);
    return doc ? decryptDoc<T>(this.keys.dataKey, id, doc) : undefined;
  }

  /** Lädt und entschlüsselt alle Dokumente. isNew = noch keine Daten vorhanden. */
  async loadAll(): Promise<{ data: AppData; isNew: boolean }> {
    const all = await this.remote.loadAllDocs();
    if (all.size === 0) return { data: initialData(), isNew: true };
    const data = emptyData();
    const base = emptyData() as unknown as Record<string, unknown>;
    for (const name of SINGLE_DOCS) {
      const v = await this.read<unknown>(all, name);
      if (v !== undefined) {
        const def = base[name];
        // Fehlende Felder mit Standardwerten auffüllen (Vorwärtskompatibilität)
        (data as unknown as Record<string, unknown>)[name] =
          def && typeof def === 'object' && !Array.isArray(def) ? { ...def, ...(v as object) } : v;
      }
    }
    const index = (await this.read<IndexDoc>(all, 'index')) ?? { months: [] };
    for (const month of index.months) {
      const m = await this.read<{ items: Tx[] }>(all, txDocName(month));
      if (m?.items?.length) data.months[month] = m.items;
    }
    return { data, isNew: false };
  }

  /** Schreibt ein Dokument; Schreibvorgänge pro Dokument werden serialisiert (letzte gewinnt). */
  save(name: string, value: unknown): Promise<void> {
    const prev = this.queues.get(name) ?? Promise.resolve();
    const next = prev.catch(() => undefined).then(async () => {
      const id = await this.idFor(name);
      const doc = await encryptDoc(this.keys.dataKey, id, value);
      await this.remote.saveDoc(id, doc);
    });
    this.queues.set(name, next);
    return next;
  }

  async remove(name: string): Promise<void> {
    const id = await this.idFor(name);
    await (this.queues.get(name) ?? Promise.resolve()).catch(() => undefined);
    await this.remote.deleteDoc(id);
  }

  saveSingle(name: SingleDocName, data: AppData): Promise<void> {
    return this.save(name, data[name]);
  }

  saveMonth(month: MonthKey, items: Tx[]): Promise<void> {
    return items.length ? this.save(txDocName(month), { items }) : this.remove(txDocName(month));
  }

  saveIndex(months: MonthKey[]): Promise<void> {
    return this.save('index', { months: [...months].sort() } satisfies IndexDoc);
  }

  /** Alle Dokumente speichern (Ersteinrichtung). */
  async saveAll(data: AppData): Promise<void> {
    const ops: Promise<void>[] = SINGLE_DOCS.map((n) => this.saveSingle(n, data));
    const months = Object.keys(data.months).filter((m) => data.months[m]!.length);
    for (const m of months) ops.push(this.saveMonth(m, data.months[m]!));
    ops.push(this.saveIndex(months));
    await Promise.all(ops);
  }
}
