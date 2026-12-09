import type { ImportProfile } from '../types';

/** Sucht ein passendes Importprofil (Kopfzeilen-Signatur), bevorzugt für das gewählte Konto. */
export function findProfile(profiles: ImportProfile[], signature: string, accountId?: string | null): ImportProfile | null {
  const matching = profiles.filter((p) => p.signature === signature);
  return matching.find((p) => p.accountId === accountId) ?? matching[0] ?? null;
}
