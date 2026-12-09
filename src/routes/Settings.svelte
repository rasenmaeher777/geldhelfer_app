<script lang="ts">
  import PageHeader from '../components/PageHeader.svelte';
  import LinkGrid from '../components/LinkGrid.svelte';
  import VaultSection from './settings/VaultSection.svelte';
  import DataSection from './settings/DataSection.svelte';
  import InstallHelp from './settings/InstallHelp.svelte';
  import ParamsSection from './settings/ParamsSection.svelte';
  import Categories from './settings/Categories.svelte';
  import Rules from './settings/Rules.svelte';
  import Profiles from './settings/Profiles.svelte';
  import { app, signOutUser } from '../lib/session.svelte';
  import { setTheme, theme, type ThemeChoice } from '../lib/theme.svelte';
  import { market } from '../lib/market.svelte';
  import { route } from '../lib/router.svelte';

  const themes: { v: ThemeChoice; l: string }[] = [{ v: 'system', l: 'System' }, { v: 'light', l: 'Hell' }, { v: 'dark', l: 'Dunkel' }];
  const sub = $derived(route.parts[1]);
</script>

{#if sub === 'categories'}
  <Categories />
{:else if sub === 'rules'}
  <Rules />
{:else if sub === 'profiles'}
  <Profiles />
{:else}
  <PageHeader title="Einstellungen" />
  <div class="stack">
    <section class="card stack">
      <h2>Profil</h2>
      <div class="row between">
        <div>
          <div class="muted">Angemeldet als</div>
          <strong>{app.user?.email}</strong>
        </div>
        <button class="btn" onclick={signOutUser}>Abmelden</button>
      </div>
    </section>

    <VaultSection />

    <section class="card stack">
      <h2>Darstellung</h2>
      <div class="segmented" role="group" aria-label="Farbschema">
        {#each themes as t (t.v)}
          <button aria-pressed={theme.choice === t.v} onclick={() => setTheme(t.v)}>{t.l}</button>
        {/each}
      </div>
    </section>

    <section class="stack">
      <h2>Kategorien, Regeln & Importprofile</h2>
      <LinkGrid items={[
        { path: '/settings/categories', label: 'Kategorien', icon: 'budget', text: 'Namen, Typen und Farben' },
        { path: '/settings/rules', label: 'Regeln', icon: 'filter', text: 'Automatische Kategorisierung beim Import' },
        { path: '/settings/profiles', label: 'Importprofile', icon: 'upload', text: 'Gespeicherte Spaltenzuordnungen je Konto' },
      ]} />
    </section>

    <ParamsSection />
    <DataSection />
    <InstallHelp />

    <section class="card stack-sm">
      <h2>Info</h2>
      <div class="row between"><span class="muted">App-Version</span><span class="num">{__APP_VERSION__}</span></div>
      <div class="row between"><span class="muted">Marktdaten vom</span><span class="num">{market.data ? new Date(market.data.updated).toLocaleString('de-DE') : 'nicht verfügbar'}</span></div>
      <div class="row between"><span class="muted">Parameter (config.json) vom</span><span class="num">{market.config.updated}</span></div>
    </section>

    <footer class="disclaimer">
      Geldhelfer ist ein privates Werkzeug. Alle Berechnungen sind Schätzungen auf Basis deiner Eingaben und allgemeiner Regeln –
      <strong>keine Anlage-, Steuer- oder Rechtsberatung</strong>. Es werden keine konkreten Produkte oder Anbieter empfohlen.
    </footer>
  </div>
{/if}
