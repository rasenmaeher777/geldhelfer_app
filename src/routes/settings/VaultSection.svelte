<script lang="ts">
  import Modal from '../../components/Modal.svelte';
  import PassphraseField from '../../components/PassphraseField.svelte';
  import { changePassphrase, db, regenerateRecovery, save, WrongSecretError } from '../../lib/session.svelte';
  import { passphraseStrength } from '../../lib/crypto/recovery';
  import { toast } from '../../lib/toast.svelte';

  let pwOpen = $state(false);
  let rkOpen = $state(false);
  let oldPass = $state('');
  let newPass = $state('');
  let newConfirm = $state('');
  let busy = $state(false);
  let error = $state('');
  let newKey = $state('');
  let noted = $state(false);

  const pwValid = $derived(!!oldPass && newPass.length >= 12 && newPass === newConfirm && passphraseStrength(newPass).score >= 2);

  function reset() { oldPass = ''; newPass = ''; newConfirm = ''; error = ''; newKey = ''; noted = false; }

  async function doChange() {
    busy = true; error = '';
    try {
      await changePassphrase(oldPass, newPass);
      pwOpen = false; reset();
      toast('Passphrase geändert.');
    } catch (e) {
      error = e instanceof WrongSecretError ? 'Die aktuelle Passphrase ist falsch.' : 'Ändern fehlgeschlagen.';
    } finally { busy = false; }
  }

  async function doRegenerate() {
    busy = true; error = '';
    try {
      newKey = await regenerateRecovery(oldPass);
      oldPass = '';
    } catch (e) {
      error = e instanceof WrongSecretError ? 'Die Passphrase ist falsch.' : 'Erzeugen fehlgeschlagen.';
    } finally { busy = false; }
  }
</script>

<section class="card stack">
  <h2>Tresor</h2>
  <div class="row">
    <button class="btn" onclick={() => { reset(); pwOpen = true; }}>Passphrase ändern</button>
    <button class="btn" onclick={() => { reset(); rkOpen = true; }}>Neuen Wiederherstellungsschlüssel erzeugen</button>
  </div>
  <label class="field">
    <span>Automatisch sperren nach {db.settings.autoLockMinutes} {db.settings.autoLockMinutes === 1 ? 'Minute' : 'Minuten'} Inaktivität</span>
    <input type="range" min="1" max="60" step="1" bind:value={db.settings.autoLockMinutes} onchange={() => save('settings')} />
  </label>
  <p class="muted">Schlüssel und entschlüsselte Daten liegen nur im Arbeitsspeicher. Beim Sperren, nach Inaktivität oder wenn die App länger im Hintergrund war, werden sie verworfen.</p>
</section>

<Modal bind:open={pwOpen} title="Passphrase ändern">
  <div class="stack">
    <p class="muted">Deine Daten bleiben unverändert – nur der Schlüssel wird neu eingewickelt.</p>
    <PassphraseField id="op" bind:value={oldPass} label="Aktuelle Passphrase" />
    <PassphraseField id="nnp" bind:value={newPass} label="Neue Passphrase" showMeter autocomplete="new-password" />
    <PassphraseField id="nnc" bind:value={newConfirm} label="Neue Passphrase bestätigen" autocomplete="new-password" />
    {#if error}<div class="notice error" role="alert">{error}</div>{/if}
  </div>
  {#snippet footer()}
    <button class="btn" onclick={() => (pwOpen = false)}>Abbrechen</button>
    <button class="btn primary" disabled={!pwValid || busy} onclick={doChange}>{busy ? 'Ändern …' : 'Ändern'}</button>
  {/snippet}
</Modal>

<Modal bind:open={rkOpen} title="Neuer Wiederherstellungsschlüssel">
  <div class="stack">
    {#if !newKey}
      <p class="muted">Der bisherige Wiederherstellungsschlüssel wird dadurch ungültig.</p>
      <PassphraseField id="rgp" bind:value={oldPass} label="Tresor-Passphrase" />
      {#if error}<div class="notice error" role="alert">{error}</div>{/if}
    {:else}
      <code class="key">{newKey}</code>
      <div class="notice warn">Notiere diesen Schlüssel jetzt – er wird nicht noch einmal angezeigt.</div>
      <label class="check"><input type="checkbox" bind:checked={noted} /> <span>Ich habe den Schlüssel sicher notiert.</span></label>
    {/if}
  </div>
  {#snippet footer()}
    {#if !newKey}
      <button class="btn" onclick={() => (rkOpen = false)}>Abbrechen</button>
      <button class="btn primary" disabled={!oldPass || busy} onclick={doRegenerate}>{busy ? 'Erzeugen …' : 'Erzeugen'}</button>
    {:else}
      <button class="btn primary" disabled={!noted} onclick={() => { rkOpen = false; reset(); }}>Fertig</button>
    {/if}
  {/snippet}
</Modal>
