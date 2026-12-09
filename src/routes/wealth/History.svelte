<script lang="ts">
  import InfoTip from '../../components/InfoTip.svelte';
  import TableScroll from '../../components/TableScroll.svelte';
  import type { ChartConfiguration } from 'chart.js';
  import Chart, { type ChartTheme } from '../../components/Chart.svelte';
  import Amount from '../../components/Amount.svelte';
  import EmptyState from '../../components/EmptyState.svelte';
  import { allTx, db, save } from '../../lib/session.svelte';
  import { market } from '../../lib/market.svelte';
  import { makeSnapshot, netWorth } from '../../lib/calc/wealth';
  import { currentMonth, formatMonth } from '../../lib/dates';
  import { formatCents } from '../../lib/money';
  import { euroTickCompact } from '../../lib/chartUtil';
  import { toast } from '../../lib/toast.svelte';

  const cm = currentMonth();
  const txs = $derived(allTx());
  const now = $derived(netWorth(db, txs, market.data));
  const snaps = $derived([...db.balances.snapshots].sort((a, b) => (a.month < b.month ? -1 : 1)));

  function refresh() {
    db.balances.snapshots = [...db.balances.snapshots.filter((s) => s.month !== cm), makeSnapshot(db, $state.snapshot(txs), market.data, cm)];
    save('balances');
    toast('Schnappschuss für diesen Monat aktualisiert.');
  }

  const build = $derived((t: ChartTheme): ChartConfiguration<'line'> => ({
    type: 'line',
    data: {
      labels: snaps.map((s) => formatMonth(s.month, true)),
      datasets: [
        { label: 'Nettovermögen', data: snaps.map((s) => s.netWorthCents), borderColor: t.accentStrong, backgroundColor: t.accent + '22', fill: true, tension: 0.25 },
        { label: 'davon Depot', data: snaps.map((s) => s.depotCents), borderColor: t.text3, borderDash: [4, 4], pointRadius: 0, tension: 0.25 },
      ],
    },
    options: {
      scales: { y: { ticks: { callback: euroTickCompact }, grid: { color: t.border } }, x: { grid: { display: false } } },
      plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 10 } }, tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${formatCents(c.raw as number)}` } } },
    },
  }));
</script>

<div class="stack">
  <div class="grid cols-3">
    <div class="card"><div class="card-title">Nettovermögen heute<InfoTip id="nettovermoegen" size="sm" /></div><div class="kpi"><Amount cents={now.netWorth} colored={false} /></div></div>
    <div class="card"><div class="card-title">Vermögen (Konten + Depot)</div><div class="kpi"><Amount cents={now.assets} colored={false} /></div><div class="kpi-sub">Depot <Amount cents={now.depot} colored={false} /></div></div>
    <div class="card"><div class="card-title">Verbindlichkeiten<InfoTip id="verbindlichkeiten" size="sm" /></div><div class="kpi"><Amount cents={now.liabilities} colored={false} /></div></div>
  </div>
  {#if snaps.length < 2}
    <div class="card"><EmptyState icon="trending" title="Verlauf entsteht mit der Zeit" text="Beim ersten Öffnen jedes Monats wird automatisch ein Schnappschuss deines Nettovermögens gespeichert. Ab dem zweiten Monat siehst du hier den Verlauf." /></div>
  {:else}
    <section class="card"><h2>Verlauf</h2><Chart {build} height={300} label="Liniendiagramm: Nettovermögen je Monat" /></section>
  {/if}
  <section class="card stack">
    <div class="row between"><h2 class="m0">Monatliche Schnappschüsse</h2><button class="btn small" onclick={refresh}>Aktuellen Monat neu erfassen</button></div>
    <TableScroll label="Nettovermögen je Monat"><table class="table">
      <thead><tr><th>Monat</th><th class="r">Vermögen</th><th class="r">Verbindlichkeiten</th><th class="r">Netto</th></tr></thead>
      <tbody>{#each [...snaps].reverse() as s (s.month)}<tr><td>{formatMonth(s.month)}</td><td class="r"><Amount cents={s.assetsCents} colored={false} /></td><td class="r"><Amount cents={s.liabilitiesCents} colored={false} /></td><td class="r"><strong><Amount cents={s.netWorthCents} colored={false} /></strong></td></tr>{/each}</tbody>
    </table></TableScroll>
  </section>
</div>

<style>.m0 { margin: 0; }</style>
