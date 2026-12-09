import { ALLOWED_UIDS, isFirebaseConfigured } from '../config/firebase';
import {
  changePassphrase as vaultChangePassphrase, createVault, recoverAndSetPassphrase,
  regenerateRecoveryKey as vaultRegenerate, unlockWithPassphrase, WrongSecretError,
  type CreatedVault, type VaultMeta,
} from './crypto/vault';
import type { DerivedKeys } from './crypto/kdf';
import type { MonthKey } from './dates';
import { emptyData, migrateCategoryColors } from './store/defaults';
import { MemoryRemote, type RemoteStore } from './store/remote';
import { Repository } from './store/repository';
import { resetRoute } from './router.svelte';
import type { AppData, SingleDocName, Tx } from './types';

export type Phase = 'init' | 'unconfigured' | 'signedOut' | 'notAllowed' | 'loadingVault' | 'setup' | 'locked' | 'opening' | 'unlocked' | 'error';

export const app = $state({
  phase: 'init' as Phase,
  user: null as { uid: string; email: string } | null,
  error: '',
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  demo: false,
});

export const sync = $state({ pending: 0, error: '' });

/** Entschlüsselte Daten – nur im Arbeitsspeicher, beim Sperren verworfen. */
export const db: AppData = $state(emptyData());

let remote: RemoteStore | null = null;
let repo: Repository | null = null;
let vaultMeta: VaultMeta | null = null;
let unsubAuth: (() => void) | null = null;

export function getRemote(): RemoteStore {
  if (!remote) throw new Error('Nicht angemeldet');
  return remote;
}

/* ------------------------------------------------------------------ Auth */

export async function startSession(): Promise<void> {
  window.addEventListener('online', () => (app.online = true));
  window.addEventListener('offline', () => (app.online = false));

  const params = new URLSearchParams(location.search);
  if (import.meta.env.DEV && params.has('demo')) {
    // Nur im Entwicklungsmodus: lokaler Demo-Speicher ohne Firebase (wird im Produktions-Build entfernt).
    app.demo = true;
    remote = new MemoryRemote();
    app.user = { uid: 'demo', email: 'demo@localhost' };
    if (params.has('seed')) {
      // ?demo&seed: Tresor mit Beispieldaten sofort geöffnet (für Layout-Tests); ?demo&seed=empty: leerer Tresor
      const { demoData } = await import('./demo/demoData');
      const created = await createVault(`demo-${crypto.randomUUID()}`, { iterations: 100_000 });
      await remote.saveVault(created.meta);
      vaultMeta = created.meta;
      const seeded = params.get('seed') === 'empty' ? null : demoData();
      if (seeded) await new Repository(remote, created.keys).saveAll(seeded);
      await open(created.keys);
      return;
    }
    app.phase = 'setup';
    return;
  }

  if (!isFirebaseConfigured()) {
    app.phase = 'unconfigured';
    return;
  }
  const fb = await import('./store/firestore');
  unsubAuth?.();
  unsubAuth = fb.watchAuth(async (user) => {
    if (!user) {
      lock();
      remote = null;
      vaultMeta = null;
      app.user = null;
      app.phase = 'signedOut';
      return;
    }
    if (app.user?.uid === user.uid && (app.phase === 'unlocked' || app.phase === 'locked')) return;
    app.user = { uid: user.uid, email: user.email ?? '' };
    if (!ALLOWED_UIDS.includes(user.uid)) {
      app.phase = 'notAllowed';
      await fb.logout();
      app.phase = 'notAllowed';
      return;
    }
    remote = new fb.FirestoreRemote(user.uid);
    await loadVault();
  });
}

export async function loadVault(): Promise<void> {
  if (!remote) return;
  app.phase = 'loadingVault';
  app.error = '';
  try {
    vaultMeta = await remote.loadVault();
    app.phase = vaultMeta ? 'locked' : 'setup';
  } catch (e) {
    const code = (e as { code?: string })?.code;
    app.error = code === 'permission-denied'
      ? 'Zugriff verweigert. Ist deine UID in den Firestore Security Rules eingetragen?'
      : !navigator.onLine
        ? 'Du bist offline und der Tresor ist noch nicht auf diesem Gerät zwischengespeichert. Bitte verbinde dich mit dem Internet.'
        : 'Der Tresor konnte nicht geladen werden. Bitte versuche es erneut.';
    app.phase = 'error';
  }
}

export async function signOutUser(): Promise<void> {
  lock();
  if (app.demo) { location.search = ''; return; }
  const fb = await import('./store/firestore');
  await fb.logout();
}

/* ------------------------------------------------------------------ Tresor */

/** Schritt 1 der Einrichtung: Schlüssel erzeugen (noch nichts gespeichert). */
export function prepareVault(passphrase: string): Promise<CreatedVault> {
  return createVault(passphrase);
}

/** Schritt 2: nachdem der Wiederherstellungsschlüssel bestätigt wurde, speichern und öffnen. */
export async function commitVault(created: CreatedVault): Promise<void> {
  const r = getRemote();
  await r.saveVault(created.meta);
  vaultMeta = created.meta;
  await open(created.keys);
}

export async function unlock(passphrase: string): Promise<void> {
  if (!vaultMeta) throw new Error('Kein Tresor geladen');
  const keys = await unlockWithPassphrase(vaultMeta, passphrase);
  await open(keys);
}

export async function recover(recoveryKey: string, newPassphrase: string): Promise<void> {
  if (!vaultMeta) throw new Error('Kein Tresor geladen');
  const { meta, keys } = await recoverAndSetPassphrase(vaultMeta, recoveryKey, newPassphrase);
  await getRemote().saveVault(meta);
  vaultMeta = meta;
  await open(keys);
}

export async function changePassphrase(oldPass: string, newPass: string): Promise<void> {
  if (!vaultMeta) throw new Error('Kein Tresor geladen');
  const meta = await vaultChangePassphrase(vaultMeta, oldPass, newPass);
  await getRemote().saveVault(meta);
  vaultMeta = meta;
}

export async function regenerateRecovery(passphrase: string): Promise<string> {
  if (!vaultMeta) throw new Error('Kein Tresor geladen');
  const { meta, recoveryKey } = await vaultRegenerate(vaultMeta, passphrase);
  await getRemote().saveVault(meta);
  vaultMeta = meta;
  return recoveryKey;
}

export { WrongSecretError };

async function open(keys: DerivedKeys): Promise<void> {
  app.phase = 'opening';
  app.error = '';
  try {
    repo = new Repository(getRemote(), keys);
    const { data, isNew } = await repo.loadAll();
    assignData(data);
    if (isNew) track(repo.saveAll(data));
    else if (migrateCategoryColors(db.categories)) save('categories');
    app.phase = 'unlocked';
    startAutoLock();
  } catch (e) {
    repo = null;
    assignData(emptyData());
    app.error = e instanceof Error ? e.message : 'Daten konnten nicht geladen werden.';
    app.phase = 'locked';
    throw e;
  }
}

function assignData(data: AppData) {
  for (const k of Object.keys(data) as (keyof AppData)[]) {
    (db as unknown as Record<string, unknown>)[k] = data[k];
  }
}

/** Sperren: Schlüssel und entschlüsselte Daten verwerfen. */
export function lock(): void {
  stopAutoLock();
  repo = null;
  assignData(emptyData());
  if (app.phase === 'unlocked' || app.phase === 'opening') app.phase = vaultMeta ? 'locked' : app.phase;
  resetRoute();
}

/** HMAC mit dem macKey des entsperrten Tresors. */
export function mac(message: string): Promise<string> {
  if (!repo) return Promise.reject(new Error('Tresor gesperrt'));
  return repo.mac(message);
}

/* ------------------------------------------------------------------ Speichern */

function track(p: Promise<unknown>): void {
  sync.pending++;
  p.then(() => { sync.error = ''; })
    .catch((e) => {
      const code = (e as { code?: string })?.code;
      sync.error = code === 'permission-denied' ? 'Speichern verweigert (Security Rules prüfen).' : 'Speichern fehlgeschlagen. Änderungen werden erneut versucht, sobald du online bist.';
    })
    .finally(() => { sync.pending--; });
}

function snapshot<T>(v: T): T {
  return $state.snapshot(v) as T;
}

/** Speichert ein einzelnes logisches Dokument (verschlüsselt). */
export function save(...names: SingleDocName[]): void {
  if (!repo) return;
  for (const n of names) track(repo.save(n, snapshot(db[n])));
}

/** Speichert die angegebenen Monatsdokumente und – falls nötig – den Index. */
export function saveMonths(months: Iterable<MonthKey>): void {
  if (!repo) return;
  const r = repo;
  for (const m of new Set(months)) {
    const items = db.months[m] ?? [];
    if (!items.length) delete db.months[m];
    track(r.saveMonth(m, snapshot(items)));
  }
  track(r.saveIndex(Object.keys(db.months)));
}

/** Fügt Buchungen hinzu bzw. ersetzt gleichnamige (nach id) und speichert die betroffenen Monate. */
export function upsertTx(list: Tx[]): void {
  const touched = new Set<MonthKey>();
  for (const tx of list) {
    const m = tx.date.slice(0, 7);
    if (!db.months[m]) db.months[m] = [];
    const arr = db.months[m]!; // Proxy verwenden, nicht das zugewiesene Roh-Array
    const i = arr.findIndex((t) => t.id === tx.id);
    if (i >= 0) arr[i] = tx; else arr.push(tx);
    arr.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    touched.add(m);
  }
  saveMonths(touched);
}

export function deleteTx(ids: Set<string>): void {
  const touched = new Set<MonthKey>();
  for (const [m, arr] of Object.entries(db.months)) {
    const next = arr.filter((t) => !ids.has(t.id));
    if (next.length !== arr.length) { db.months[m] = next; touched.add(m); }
  }
  saveMonths(touched);
}

/** Verschiebt eine Buchung bei Datumsänderung in den richtigen Monat. */
export function updateTx(oldDate: string, tx: Tx): void {
  const oldM = oldDate.slice(0, 7);
  const newM = tx.date.slice(0, 7);
  if (oldM !== newM && db.months[oldM]) {
    db.months[oldM] = db.months[oldM]!.filter((t) => t.id !== tx.id);
    upsertTx([tx]);
    saveMonths([oldM]);
  } else {
    upsertTx([tx]);
  }
}

export function allTx(): Tx[] {
  return Object.values(db.months).flat();
}

/* ------------------------------------------------------------------ Auto-Sperre */

let lastActivity = Date.now();
let hiddenAt: number | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
const activity = () => { lastActivity = Date.now(); };
const onVisibility = () => {
  if (document.visibilityState === 'hidden') {
    hiddenAt = Date.now();
  } else {
    if (hiddenAt && Date.now() - hiddenAt > lockMs()) lock();
    hiddenAt = null;
    activity();
  }
};
const lockMs = () => Math.min(60, Math.max(1, db.settings.autoLockMinutes || 10)) * 60_000;

function startAutoLock() {
  stopAutoLock();
  lastActivity = Date.now();
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll']) window.addEventListener(ev, activity, { passive: true, capture: true });
  document.addEventListener('visibilitychange', onVisibility);
  timer = setInterval(() => {
    if (Date.now() - lastActivity > lockMs()) lock();
  }, 10_000);
}

function stopAutoLock() {
  if (timer) clearInterval(timer);
  timer = null;
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll']) window.removeEventListener(ev, activity, { capture: true });
  document.removeEventListener('visibilitychange', onVisibility);
}

/** Nach Backup-Import oder Löschen: Tresor neu laden. */
export async function reloadAfterRestore(): Promise<void> {
  lock();
  await loadVault();
}
