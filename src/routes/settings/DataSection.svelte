<script lang="ts">
  import Modal from '../../components/Modal.svelte';
  import { getRemote, reloadAfterRestore } from '../../lib/session.svelte';
  import { backupFileName, createBackup, parseBackup, restoreBackup, type BackupFile } from '../../lib/store/backup';
  import { toast } from '../../lib/toast.svelte';

  let busy = $state(false);
  let pending: BackupFile | null = $state(null);
  let importOpen = $state(false);
  let deleteOpen = $state(false);
  let deleteStep = $state(1);
  let deleteWord = $state('');
  let error = $state('');

  async function exportBackup() {
    busy = true;
    try {
      const b = await createBackup(getRemote());
      const blob = new Blob([JSON.stringify(b)], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = backupFileName();
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast('Backup erstellt.');
    } catch {
      toast('Backup konnte nicht erstellt werden.', 'error');
    } finally { busy = false; }
  }

  async function pick(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    error = '';
    try {
      pending = parseBackup(await file.text());
      importOpen = true;
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Ungültige Datei', 'error');
    }
  }

  async function doImport() {
    if (!pending) return;
    busy = true;
    try {
      await restoreBackup(getRemote(), pending);
      importOpen = false; pending = null;
      toast('Backup eingespielt. Bitte mit der Passphrase des Backups entsperren.');
      await reloadAfterRestore();
    } catch {
      error = 'Import fehlgeschlagen. Bitte Verbindung prüfen.';
    } finally { busy = false; }
  }

  async function doDelete() {
    busy = true;
    try {
      await getRemote().deleteEverything();
      deleteOpen = false;
      toast('Alle Daten wurden gelöscht.');
      await reloadAfterRestore();
    } catch {
      error = 'Löschen fehlgeschlagen. Bitte Verbindung prüfen.';
    } finally { busy = false; }
  }
</script>

<section class="card stack">
  <h2>Daten & Backup</h2>
  <p class="muted">Das Backup enthält nur verschlüsselte Dokumente und die Tresor-Metadaten. Ohne Passphrase oder Wiederherstellungsschlüssel ist es unlesbar.</p>
  <div class="row">
    <button class="btn" onclick={exportBackup} disabled={busy}>Backup exportieren</button>
    <label class="btn">
      Backup importieren
      <input type="file" accept=".geldhelfer-backup,application/json,application/octet-stream" class="sr-only" onchange={pick} />
    </label>
  </div>
  <hr />
  <div class="row between">
    <div><strong>Alle Daten löschen</strong><br /><small class="muted">Entfernt Tresor und alle Dokumente endgültig aus Firestore.</small></div>
    <button class="btn danger" onclick={() => { deleteOpen = true; deleteStep = 1; deleteWord = ''; error = ''; }}>Alle Daten löschen</button>
  </div>
</section>

<Modal bind:open={importOpen} title="Backup importieren">
  {#if pending}
    <div class="stack">
      <p>Backup vom <strong>{new Date(pending.exportedAt).toLocaleString('de-DE')}</strong> mit {Object.keys(pending.docs).length} Dokumenten.</p>
      <div class="notice warn">Der Import <strong>überschreibt alle aktuellen Daten</strong> in deinem Konto. Danach entsperrst du mit der Passphrase, die zum Zeitpunkt des Backups galt.</div>
      {#if error}<div class="notice error" role="alert">{error}</div>{/if}
    </div>
  {/if}
  {#snippet footer()}
    <button class="btn" onclick={() => (importOpen = false)}>Abbrechen</button>
    <button class="btn primary" disabled={busy} onclick={doImport}>{busy ? 'Importieren …' : 'Überschreiben und importieren'}</button>
  {/snippet}
</Modal>

<Modal bind:open={deleteOpen} title="Alle Daten löschen">
  <div class="stack">
    {#if deleteStep === 1}
      <p>Möchtest du wirklich <strong>alle</strong> Daten löschen? Ohne Backup ist das nicht rückgängig zu machen.</p>
    {:else}
      <label class="field"><span>Zur Bestätigung „LÖSCHEN“ eingeben</span>
        <input bind:value={deleteWord} autocomplete="off" autocapitalize="characters" />
      </label>
    {/if}
    {#if error}<div class="notice error" role="alert">{error}</div>{/if}
  </div>
  {#snippet footer()}
    <button class="btn" onclick={() => (deleteOpen = false)}>Abbrechen</button>
    {#if deleteStep === 1}
      <button class="btn danger" onclick={() => (deleteStep = 2)}>Weiter</button>
    {:else}
      <button class="btn danger" disabled={deleteWord.trim() !== 'LÖSCHEN' || busy} onclick={doDelete}>{busy ? 'Löschen …' : 'Endgültig löschen'}</button>
    {/if}
  {/snippet}
</Modal>
