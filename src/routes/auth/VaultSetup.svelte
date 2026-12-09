<script lang="ts">
  import AuthShell from './AuthShell.svelte';
  import PassphraseField from '../../components/PassphraseField.svelte';
  import { app, commitVault, prepareVault, signOutUser } from '../../lib/session.svelte';
  import { passphraseStrength } from '../../lib/crypto/recovery';
  import type { CreatedVault } from '../../lib/crypto/vault';

  let pass = $state('');
  let confirm = $state('');
  let busy = $state(false);
  let error = $state('');
  let created: CreatedVault | null = $state.raw(null);
  let noted = $state(false);

  const strength = $derived(passphraseStrength(pass));
  const valid = $derived(pass.length >= 12 && pass === confirm && strength.score >= 2);

  async function create(e: SubmitEvent) {
    e.preventDefault();
    if (!valid) return;
    busy = true; error = '';
    try {
      created = await prepareVault(pass);
      pass = ''; confirm = '';
    } catch {
      error = 'Der Tresor konnte nicht erstellt werden.';
    } finally { busy = false; }
  }

  async function finish() {
    if (!created || !noted) return;
    busy = true; error = '';
    try {
      await commitVault(created);
      created = null;
    } catch {
      error = 'Speichern fehlgeschlagen. Bitte prüfe deine Verbindung und die Security Rules.';
    } finally { busy = false; }
  }

  function print() { window.print(); }
</script>

{#if !created}
  <AuthShell title="Tresor einrichten" subtitle="Alle Finanzdaten werden auf diesem Gerät mit deiner Tresor-Passphrase verschlüsselt. Der Server sieht nur unlesbaren Chiffretext.">
    {#if app.demo}<div class="notice warn">Demo-Modus (nur Entwicklung): Daten liegen nur im Arbeitsspeicher.</div>{/if}
    <form class="stack" onsubmit={create}>
      <div class="notice">Die Tresor-Passphrase ist <strong>getrennt</strong> von deinem Login-Passwort. Mindestens 12 Zeichen – am besten mehrere zufällige Wörter.</div>
      <PassphraseField id="np" bind:value={pass} label="Neue Tresor-Passphrase" showMeter autocomplete="new-password" />
      <PassphraseField id="npc" bind:value={confirm} label="Passphrase bestätigen" autocomplete="new-password" />
      {#if confirm && pass !== confirm}<small class="negative">Die Eingaben stimmen nicht überein.</small>{/if}
      {#if pass.length >= 12 && strength.score < 2}<small class="warning-text">Bitte wähle eine stärkere Passphrase.</small>{/if}
      {#if error}<div class="notice error" role="alert">{error}</div>{/if}
      <button class="btn primary block" disabled={!valid || busy}>{busy ? 'Schlüssel werden erzeugt …' : 'Weiter'}</button>
      <button type="button" class="btn ghost block" onclick={signOutUser}>Abmelden</button>
    </form>
  </AuthShell>
{:else}
  <AuthShell title="Wiederherstellungsschlüssel" subtitle="Mit diesem Schlüssel kommst du an deine Daten, falls du die Passphrase vergisst. Er wird nur jetzt angezeigt." wide>
    <code class="key" aria-label="Wiederherstellungsschlüssel">{created.recoveryKey}</code>
    <div class="notice warn">Schreibe ihn ab oder drucke ihn aus und bewahre ihn sicher auf (nicht als Screenshot in der Cloud). Ohne Passphrase <em>und</em> ohne diesen Schlüssel sind deine Daten unwiederbringlich verloren.</div>
    <div class="row">
      <button class="btn" onclick={print}>Drucken</button>
    </div>
    <label class="check"><input type="checkbox" bind:checked={noted} /> <span>Ich habe den Wiederherstellungsschlüssel sicher notiert.</span></label>
    {#if error}<div class="notice error" role="alert">{error}</div>{/if}
    <button class="btn primary block" disabled={!noted || busy} onclick={finish}>{busy ? 'Speichern …' : 'Tresor anlegen'}</button>
  </AuthShell>
{/if}
