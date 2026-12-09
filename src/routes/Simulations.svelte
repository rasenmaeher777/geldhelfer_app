<script lang="ts">
  import PageHeader from '../components/PageHeader.svelte';
  import SavingsPlan from './sim/SavingsPlan.svelte';
  import Withdrawal from './sim/Withdrawal.svelte';
  import SmallCalcs from './sim/SmallCalcs.svelte';
  import TaxEstimate from './sim/TaxEstimate.svelte';
  import { navigate, route } from '../lib/router.svelte';

  const tabs = [
    { id: 'plan', label: 'Sparplan' },
    { id: 'withdrawal', label: 'Entnahme' },
    { id: 'emergency', label: 'Notgroschen' },
    { id: 'interest', label: 'Zinsen' },
    { id: 'tax', label: 'Vorabpauschale' },
  ];
  const tab = $derived(route.parts[1] ?? 'plan');
</script>

<PageHeader title="Simulationen" subtitle="Rechner mit Annahmen – Ergebnisse sind keine Prognosen." />
<div class="segmented tabs" role="tablist" aria-label="Rechner">
  {#each tabs as t (t.id)}<button role="tab" aria-selected={tab === t.id} onclick={() => navigate(`/simulations/${t.id}`)}>{t.label}</button>{/each}
</div>

{#if tab === 'withdrawal'}<Withdrawal />
{:else if tab === 'emergency'}<SmallCalcs mode="emergency" />
{:else if tab === 'interest'}<SmallCalcs mode="interest" />
{:else if tab === 'tax'}<TaxEstimate />
{:else}<SavingsPlan />{/if}

<style>.tabs { margin-bottom: var(--s-5); }</style>
