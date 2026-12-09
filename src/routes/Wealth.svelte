<script lang="ts">
  import PageHeader from '../components/PageHeader.svelte';
  import InfoTip from '../components/InfoTip.svelte';
  import PageIntro from '../components/PageIntro.svelte';
  import Accounts from './wealth/Accounts.svelte';
  import Depot from './wealth/Depot.svelte';
  import Allocation from './wealth/Allocation.svelte';
  import History from './wealth/History.svelte';
  import { route, navigate } from '../lib/router.svelte';

  const tabs = [
    { id: 'accounts', label: 'Konten' },
    { id: 'depot', label: 'Depot' },
    { id: 'allocation', label: 'Aufteilung' },
    { id: 'history', label: 'Verlauf' },
  ];
  const tab = $derived(route.parts[1] ?? 'accounts');
</script>

<PageHeader title="Vermögen" eyebrow="Was habe ich?" info="nettovermoegen" subtitle="Alle Konten, dein Depot und wie sich dein Vermögen entwickelt." />

<PageIntro id="wealth" icon="bank" tone="violet" steps={[
  'Konten anlegen (Giro, Tagesgeld …) und den aktuellen Kontostand eintragen.',
  'Das Tagesgeld-Konto als „zählt zum Notgroschen“ markieren.',
  'Optional: ETFs und Aktien im Depot erfassen.',
]}>
  <p>Hier siehst du, was du <strong>besitzt</strong> und was du <strong>schuldest</strong>. Die Differenz ist dein Nettovermögen. Jeden Monat merkt sich die App den Stand – so siehst du unter „Verlauf“, ob es aufwärts geht.</p>
</PageIntro>
<div class="segmented tabs" role="tablist" aria-label="Bereiche">
  {#each tabs as t (t.id)}
    <button role="tab" aria-selected={tab === t.id} onclick={() => navigate(`/wealth/${t.id}`)}>{t.label}</button>
  {/each}
</div>

{#if tab === 'depot'}<Depot />
{:else if tab === 'allocation'}<Allocation />
{:else if tab === 'history'}<History />
{:else}<Accounts />{/if}

<style>
  .tabs { margin-bottom: var(--s-5); }
</style>
