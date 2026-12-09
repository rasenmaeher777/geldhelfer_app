<script lang="ts">
  import PageHeader from '../components/PageHeader.svelte';
  import InfoTip from '../components/InfoTip.svelte';
  import PageIntro from '../components/PageIntro.svelte';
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

<PageHeader title="Rechner" eyebrow="Was plane ich?" info="sparplan" subtitle="Was-wäre-wenn: Spiele mit Beträgen, Laufzeiten und Zinsen." />

<PageIntro id="simulations" icon="calculator" tone="violet">
  <p>Die Rechner beantworten Fragen wie <em>„Was wird aus 100 € im Monat in 20 Jahren?“</em> (Sparplan), <em>„Wie lange reicht mein Erspartes?“</em> (Entnahme) oder <em>„Wie hoch sollte mein Notgroschen sein?“</em>. Alle Ergebnisse beruhen auf Annahmen – die Zukunft kennt niemand. Darum zeigt der Sparplan drei Szenarien: vorsichtig, mittel und optimistisch.</p>
</PageIntro>
<div class="segmented tabs" role="tablist" aria-label="Rechner">
  {#each tabs as t (t.id)}<button role="tab" aria-selected={tab === t.id} onclick={() => navigate(`/simulations/${t.id}`)}>{t.label}</button>{/each}
</div>

{#if tab === 'withdrawal'}<Withdrawal />
{:else if tab === 'emergency'}<SmallCalcs mode="emergency" />
{:else if tab === 'interest'}<SmallCalcs mode="interest" />
{:else if tab === 'tax'}<TaxEstimate />
{:else}<SavingsPlan />{/if}

<style>.tabs { margin-bottom: var(--s-5); }</style>
