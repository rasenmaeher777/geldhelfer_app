<script lang="ts">
  import AuthShell from './AuthShell.svelte';
  import { app, loadVault, signOutUser } from '../../lib/session.svelte';
</script>

{#if app.phase === 'unconfigured'}
  <AuthShell title="Firebase ist noch nicht eingerichtet" subtitle="Trage die Werte deines Firebase-Projekts in src/config/firebase.ts ein und baue die App neu. Die Anleitung steht in der README.">
    <div class="notice">Zum lokalen Ausprobieren ohne Firebase: <code>npm run dev</code> und die Adresse mit <code>?demo</code> öffnen (nur im Entwicklungsmodus verfügbar).</div>
  </AuthShell>
{:else if app.phase === 'notAllowed'}
  <AuthShell title="Kein Zugang" subtitle="Dieses Konto ist für Geldhelfer nicht freigeschaltet. Du wurdest abgemeldet.">
    <div class="notice">Bitte den Besitzer, deine Nutzer-UID in <code>ALLOWED_UIDS</code> und in den Firestore Security Rules einzutragen.</div>
    <button class="btn block" onclick={() => (app.phase = 'signedOut')}>Zurück zur Anmeldung</button>
  </AuthShell>
{:else if app.phase === 'error'}
  <AuthShell title="Tresor nicht erreichbar">
    <div class="notice error" role="alert">{app.error}</div>
    <button class="btn primary block" onclick={loadVault}>Erneut versuchen</button>
    <button class="btn ghost block" onclick={signOutUser}>Abmelden</button>
  </AuthShell>
{:else}
  <AuthShell title={app.phase === 'opening' ? 'Daten werden entschlüsselt …' : 'Geldhelfer wird geladen …'}>
    <div class="stack-sm" aria-busy="true">
      <div class="skeleton" style="height: 44px"></div>
      <div class="skeleton" style="height: 44px; width: 70%"></div>
    </div>
  </AuthShell>
{/if}
