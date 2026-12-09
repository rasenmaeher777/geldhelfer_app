<script lang="ts">
  import AuthShell from './AuthShell.svelte';
  import { app } from '../../lib/session.svelte';

  let email = $state('');
  let password = $state('');
  let busy = $state(false);
  let error = $state('');
  let info = $state('');

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    error = ''; info = '';
    busy = true;
    const fb = await import('../../lib/store/firestore');
    try {
      await fb.login(email, password);
      password = '';
    } catch (err) {
      error = fb.authErrorMessage(err);
    } finally {
      busy = false;
    }
  }

  async function forgot() {
    error = ''; info = '';
    if (!email.includes('@')) { error = 'Bitte gib zuerst deine E-Mail-Adresse ein.'; return; }
    const fb = await import('../../lib/store/firestore');
    try {
      await fb.resetPassword(email);
      info = 'Falls ein Konto existiert, wurde eine E-Mail zum Zurücksetzen des Login-Passworts versendet. (Deine Tresor-Passphrase bleibt davon unberührt.)';
    } catch (err) {
      error = fb.authErrorMessage(err);
    }
  }
</script>

<AuthShell title="Anmelden" subtitle="Privater Finanzplaner – nur für eingeladene Personen.">
  <form class="stack" onsubmit={submit}>
    <label class="field"><span>E-Mail</span>
      <input type="email" bind:value={email} autocomplete="username" required autocapitalize="off" inputmode="email" />
    </label>
    <label class="field"><span>Login-Passwort</span>
      <input type="password" bind:value={password} autocomplete="current-password" required />
    </label>
    {#if error}<div class="notice error" role="alert">{error}</div>{/if}
    {#if info}<div class="notice accent" role="status">{info}</div>{/if}
    {#if !app.online}<div class="notice warn">Du bist offline. Die Anmeldung braucht eine Internetverbindung.</div>{/if}
    <button class="btn primary block" disabled={busy}>{busy ? 'Anmelden …' : 'Anmelden'}</button>
    <button type="button" class="btn ghost block" onclick={forgot}>Passwort vergessen?</button>
  </form>
  <p class="disclaimer">Konten werden ausschließlich vom Besitzer in der Firebase-Konsole angelegt. Eine Registrierung ist nicht möglich.</p>
</AuthShell>
