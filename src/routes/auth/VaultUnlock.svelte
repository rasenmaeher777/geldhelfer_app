<script lang="ts">
  import AuthShell from './AuthShell.svelte';
  import PassphraseField from '../../components/PassphraseField.svelte';
  import { app, recover, signOutUser, unlock, WrongSecretError } from '../../lib/session.svelte';
  import { passphraseStrength } from '../../lib/crypto/recovery';

  let mode = $state<'unlock' | 'recover'>('unlock');
  let pass = $state('');
  let recoveryKey = $state('');
  let newPass = $state('');
  let newConfirm = $state('');
  let busy = $state(false);
  let error = $state('');

  const recoverValid = $derived(newPass.length >= 12 && newPass === newConfirm && passphraseStrength(newPass).score >= 2 && recoveryKey.replace(/\s/g, '').length >= 32);

  async function doUnlock(e: SubmitEvent) {
    e.preventDefault();
    busy = true; error = '';
    try {
      await unlock(pass);
      pass = '';
    } catch (err) {
      error = err instanceof WrongSecretError ? 'Die Passphrase ist falsch.' : (err instanceof Error ? err.message : 'Entsperren fehlgeschlagen.');
    } finally { busy = false; }
  }

  async function doRecover(e: SubmitEvent) {
    e.preventDefault();
    if (!recoverValid) return;
    busy = true; error = '';
    try {
      await recover(recoveryKey, newPass);
      recoveryKey = ''; newPass = ''; newConfirm = '';
    } catch (err) {
      error = err instanceof WrongSecretError ? (err.message !== 'Entsperren fehlgeschlagen' ? err.message : 'Der Wiederherstellungsschlüssel ist falsch.') : 'Wiederherstellung fehlgeschlagen.';
    } finally { busy = false; }
  }
</script>

{#if mode === 'unlock'}
  <AuthShell title="Tresor entsperren" subtitle={app.user?.email ? `Angemeldet als ${app.user.email}` : ''}>
    <form class="stack" onsubmit={doUnlock}>
      <PassphraseField id="up" bind:value={pass} />
      {#if error || app.error}<div class="notice error" role="alert">{error || app.error}</div>{/if}
      <button class="btn primary block" disabled={!pass || busy}>{busy ? 'Entschlüsseln …' : 'Entsperren'}</button>
      <button type="button" class="btn ghost block" onclick={() => { mode = 'recover'; error = ''; }}>Passphrase vergessen?</button>
      <button type="button" class="btn ghost block" onclick={signOutUser}>Abmelden</button>
    </form>
  </AuthShell>
{:else}
  <AuthShell title="Mit Wiederherstellungsschlüssel entsperren" subtitle="Gib deinen Wiederherstellungsschlüssel ein und lege eine neue Tresor-Passphrase fest.">
    <form class="stack" onsubmit={doRecover}>
      <label class="field"><span>Wiederherstellungsschlüssel</span>
        <textarea rows="2" bind:value={recoveryKey} autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD EFGH IJKL …"></textarea>
      </label>
      <PassphraseField id="rp" bind:value={newPass} label="Neue Tresor-Passphrase" showMeter autocomplete="new-password" />
      <PassphraseField id="rpc" bind:value={newConfirm} label="Neue Passphrase bestätigen" autocomplete="new-password" />
      {#if newConfirm && newPass !== newConfirm}<small class="negative">Die Eingaben stimmen nicht überein.</small>{/if}
      {#if error}<div class="notice error" role="alert">{error}</div>{/if}
      <button class="btn primary block" disabled={!recoverValid || busy}>{busy ? 'Wiederherstellen …' : 'Wiederherstellen und entsperren'}</button>
      <button type="button" class="btn ghost block" onclick={() => { mode = 'unlock'; error = ''; }}>Zurück</button>
    </form>
  </AuthShell>
{/if}
