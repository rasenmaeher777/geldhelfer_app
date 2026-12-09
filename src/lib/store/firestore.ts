import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence, indexedDBLocalPersistence, initializeAuth, onAuthStateChanged,
  sendPasswordResetEmail, signInWithEmailAndPassword, signOut, type Auth, type User,
} from 'firebase/auth';
import {
  collection, deleteDoc, doc, getDoc, getDocs, initializeFirestore, persistentLocalCache,
  persistentMultipleTabManager, setDoc, writeBatch, type Firestore,
} from 'firebase/firestore';
import { firebaseConfig } from '../../config/firebase';
import { isEncryptedDoc, isVaultMeta, type EncryptedDoc, type VaultMeta } from '../crypto/vault';
import type { RemoteStore } from './remote';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

export function firebase() {
  if (!app) {
    app = initializeApp(firebaseConfig);
    // IndexedDB-Persistenz ist im iOS-Standalone-Modus zuverlässiger als localStorage.
    auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
    auth.languageCode = 'de';
    try {
      db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
    } catch {
      db = initializeFirestore(app, {});
    }
  }
  return { app: app!, auth: auth!, db: db! };
}

export const watchAuth = (cb: (u: User | null) => void) => onAuthStateChanged(firebase().auth, cb);
export const login = (email: string, password: string) => signInWithEmailAndPassword(firebase().auth, email.trim(), password);
export const logout = () => signOut(firebase().auth);
export const resetPassword = (email: string) => sendPasswordResetEmail(firebase().auth, email.trim());

export class FirestoreRemote implements RemoteStore {
  constructor(private uid: string) {}

  private get fs() { return firebase().db; }
  private vaultRef() { return doc(this.fs, 'users', this.uid, 'meta', 'vault'); }
  private docsCol() { return collection(this.fs, 'users', this.uid, 'docs'); }

  async loadVault(): Promise<VaultMeta | null> {
    const snap = await getDoc(this.vaultRef());
    if (!snap.exists()) return null;
    const data = snap.data();
    if (!isVaultMeta(data)) throw new Error('Die Tresor-Daten haben ein unerwartetes Format.');
    return data;
  }

  async saveVault(meta: VaultMeta): Promise<void> {
    await setDoc(this.vaultRef(), meta);
  }

  async loadAllDocs(): Promise<Map<string, EncryptedDoc>> {
    const snap = await getDocs(this.docsCol());
    const out = new Map<string, EncryptedDoc>();
    snap.forEach((d) => {
      const data = d.data();
      if (isEncryptedDoc(data)) out.set(d.id, { v: 1, iv: data.iv, ct: data.ct, updatedAt: data.updatedAt });
    });
    return out;
  }

  async saveDoc(id: string, d: EncryptedDoc): Promise<void> {
    await setDoc(doc(this.docsCol(), id), d);
  }

  async deleteDoc(id: string): Promise<void> {
    await deleteDoc(doc(this.docsCol(), id));
  }

  private async deleteAllDocs(): Promise<void> {
    const snap = await getDocs(this.docsCol());
    let batch = writeBatch(this.fs);
    let n = 0;
    for (const d of snap.docs) {
      batch.delete(d.ref);
      if (++n % 400 === 0) { await batch.commit(); batch = writeBatch(this.fs); }
    }
    await batch.commit();
  }

  async replaceAll(meta: VaultMeta, docs: Map<string, EncryptedDoc>): Promise<void> {
    await this.deleteAllDocs();
    let batch = writeBatch(this.fs);
    let n = 0;
    for (const [id, d] of docs) {
      batch.set(doc(this.docsCol(), id), d);
      if (++n % 400 === 0) { await batch.commit(); batch = writeBatch(this.fs); }
    }
    batch.set(this.vaultRef(), meta);
    await batch.commit();
  }

  async deleteEverything(): Promise<void> {
    await this.deleteAllDocs();
    await deleteDoc(this.vaultRef());
  }
}

export function authErrorMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'E-Mail-Adresse oder Passwort ist falsch.';
    case 'auth/too-many-requests':
      return 'Zu viele Versuche. Bitte warte einen Moment und versuche es erneut.';
    case 'auth/network-request-failed':
      return 'Keine Verbindung zum Server. Bitte prüfe deine Internetverbindung.';
    case 'auth/user-disabled':
      return 'Dieses Konto wurde deaktiviert.';
    case 'permission-denied':
      return 'Zugriff verweigert. Ist deine UID in den Security Rules eingetragen?';
    case 'unavailable':
      return 'Der Server ist gerade nicht erreichbar (offline?).';
    default:
      return 'Etwas ist schiefgelaufen. Bitte versuche es erneut.';
  }
}
