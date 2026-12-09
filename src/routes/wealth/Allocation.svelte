<script lang="ts">
  import InfoTip from '../../components/InfoTip.svelte';
  import TableScroll from '../../components/TableScroll.svelte';
  import type { ChartConfiguration } from 'chart.js';
  import Chart, { type ChartTheme } from '../../components/Chart.svelte';
  import AmountInput from '../../components/AmountInput.svelte';
  import EmptyState from '../../components/EmptyState.svelte';
  import AllocationEditor from './AllocationEditor.svelte';
  import { allTx, db } from '../../lib/session.svelte';
  import { market } from '../../lib/market.svelte';
  import { allocation } from '../../lib/calc/wealth';
  import { rebalance } from '../../lib/calc/rebalance';
  import { livingFor } from '../../lib/calc/summary';
  import { ASSET_CLASSES, type AssetClass } from '../../lib/types';
  import { formatCents, formatPercent } from '../../lib/money';

  const COLORS: Record<AssetClass, string> = { equity_etf: '#F59E0B', bond_etf: '#6B7280', money_market: '#A3A3A3', stock: '#B45309', gold: '#FCD34D', crypto: '#404040', other: '#D6D3D1' };
  const cur = $derived(allocation(db.holdings, market.data));
  const total = $derived(Object.values(cur).reduce((a, b) => a + b, 0));
  const tSum = $derived(ASSET_CLASSES.reduce((s, c) => s + (db.settings.targetAllocation[c.value] ?? 0), 0));
  let contribution: number | null = $state(Math.max(0, livingFor(db, allTx()).freeSavings) || 50000);
  const result = $derived(contribution ? rebalance(cur, db.settings.targetAllocation, contribution) : null);

  const build = $derived((t: ChartTheme): ChartConfiguration<'doughnut'> => {
    const used = ASSET_CLASSES.filter((c) => cur[c.value] > 0 || (db.settings.targetAllocation[c.value] ?? 0) > 0);
    return {
      type: 'doughnut',
      data: {
        labels: used.map((c) => c.label),
        datasets: [
          { label: 'Ist', data: used.map((c) => cur[c.value] / 100), backgroundColor: used.map((c) => COLORS[c.value]), borderColor: t.surface, borderWidth: 2 },
          { label: 'Ziel', data: used.map((c) => db.settings.targetAllocation[c.value] ?? 0), backgroundColor: used.map((c) => COLORS[c.value] + '88'), borderColor: t.surface, borderWidth: 2 },
        ],
      },
      options: {
        cutout: '45%',
        plugins: {
          legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 10, color: t.text2 } },
          tooltip: { callbacks: { label: (c) => c.datasetIndex === 0 ? `Ist: ${formatCents(Math.round((c.raw as number) * 100))}` : `Ziel: ${c.raw} %` } },
        },
      },
    };
  });
</script>

<div class="stack">
  {#if !total}
    <div class="card"><EmptyState icon="budget" title="Noch keine Depotwerte" text="Lege im Reiter „Depot“ Positionen an, um Ist- und Zielaufteilung zu vergleichen." /></div>
  {:else}
    <div class="grid cols-2 alloc">
      <section class="card">
        <h2>Ist (außen) vs. Ziel (innen)</h2>
        <Chart {build} height={300} label="Ringdiagramm: aktuelle Aufteilung nach Anlageklasse im Vergleich zur Zielaufteilung" />
      </section>
      <section class="card">
        <h2>Abweichung</h2>
        <TableScroll label="Abweichung je Anlageklasse"><table class="table">
          <thead><tr><th>Klasse</th><th class="r">Ist</th><th class="r">Ziel</th><th class="r">Wert</th></tr></thead>
          <tbody>
            {#each ASSET_CLASSES.filter((c) => cur[c.value] > 0 || (db.settings.targetAllocation[c.value] ?? 0) > 0) as c (c.value)}
              {@const ist = cur[c.value] / total}
              {@const ziel = tSum ? (db.settings.targetAllocation[c.value] ?? 0) / tSum : 0}
              <tr>
                <td><span class="dot" style:background={COLORS[c.value]}></span> {c.label}</td>
                <td class="r num">{formatPercent(ist)}</td>
                <td class="r num">{formatPercent(ziel)}</td>
                <td class="r num">{formatCents(cur[c.value], { whole: true })}</td>
              </tr>
            {/each}
          </tbody>
        </table></TableScroll>
      </section>
    </div>
  {/if}

  <section class="card stack">
    <h2>Zielaufteilung<InfoTip id="zielaufteilung" /></h2>
    <AllocationEditor />
  </section>

  <section class="card stack">
    <h2>Rebalancing über die nächste Sparrate<InfoTip id="rebalancing" /></h2>
    <p class="muted m0">Wie sollte die nächste Sparrate verteilt werden, um sich der Zielaufteilung zu nähern? Es werden nur Käufe vorgeschlagen.</p>
    <div class="narrow"><AmountInput id="rb-amt" label="Sparrate" bind:value={contribution} /></div>
    {#if result && contribution}
      <ul class="list">
        {#each ASSET_CLASSES.filter((c) => result.buys[c.value]) as c (c.value)}
          <li class="row between rb"><span><span class="dot" style:background={COLORS[c.value]}></span> {c.label}</span><strong class="num">{formatCents(result.buys[c.value]!)}</strong></li>
        {/each}
      </ul>
      {#if Object.keys(result.overweight).length}
        <div class="notice">Zur Info – nach dem Kauf weiterhin übergewichtet:
          {ASSET_CLASSES.filter((c) => result.overweight[c.value]).map((c) => `${c.label} (+${formatCents(result.overweight[c.value]!, { whole: true })})`).join(', ')}.
          Ein Ausgleich durch Verkäufe kann Steuern auslösen und ist hier bewusst kein Vorschlag.</div>
      {/if}
    {/if}
    <p class="disclaimer">Rechnerische Verteilung nach deiner eigenen Zielaufteilung – keine Anlageberatung.</p>
  </section>
</div>

<style>
  .m0 { margin: 0; }
  .narrow { max-width: 280px; }
  .rb { padding: var(--s-2) 0; }
  @media (max-width: 1099px) { .alloc { grid-template-columns: minmax(0, 1fr); } }
</style>
