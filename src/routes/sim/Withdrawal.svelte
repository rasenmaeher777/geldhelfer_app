<script lang="ts">
  import type { ChartConfiguration } from 'chart.js';
  import AmountInput from '../../components/AmountInput.svelte';
  import PercentInput from '../../components/PercentInput.svelte';
  import Chart, { type ChartTheme } from '../../components/Chart.svelte';
  import { market } from '../../lib/market.svelte';
  import { withdrawalPlan } from '../../lib/calc/simulate';
  import { formatCents } from '../../lib/money';
  import { euroTickCompact } from '../../lib/chartUtil';

  let capital: number | null = $state(25000000);
  let monthly: number | null = $state(100000);
  let rate = $state(market.config.scenarios.vorsichtig + 0.01);
  let inflation = $state(market.config.scenarios.inflation);
  let indexed = $state(true);
  const r = $derived(withdrawalPlan({ capital: capital ?? 0, monthly: monthly ?? 0, rate, inflation, indexed }));
  const yrs = $derived(r.months == null ? null : Math.floor(r.months / 12));
  const build = $derived((t: ChartTheme): ChartConfiguration<'line'> => ({
    type: 'line',
    data: { labels: r.points.map((p) => `${p.year} J.`), datasets: [{ label: 'Kapital', data: r.points.map((p) => p.capital), borderColor: t.accentStrong, backgroundColor: t.accent + '22', fill: true, pointRadius: 0, tension: 0.2 }] },
    options: { scales: { y: { ticks: { callback: euroTickCompact } }, x: { grid: { display: false } } }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => formatCents(c.raw as number, { whole: true }) } } } },
  }));
</script>

<div class="stack">
  <section class="card stack">
    <div class="form-grid">
      <AmountInput id="wd-c" label="Kapital" bind:value={capital} />
      <AmountInput id="wd-m" label="Monatliche Entnahme" bind:value={monthly} />
      <PercentInput id="wd-r" label="Rendite p. a. (Annahme)" bind:value={rate} />
      <PercentInput id="wd-i" label="Inflation p. a." bind:value={inflation} />
    </div>
    <label class="check"><input type="checkbox" bind:checked={indexed} /> <span>Entnahme jährlich um die Inflation erhöhen (Kaufkraft halten)</span></label>
  </section>
  <section class="card stack">
    <div class="kpi">{r.months == null ? 'Über 100 Jahre' : `${yrs} Jahre${r.months % 12 ? ` und ${r.months % 12} Monate` : ''}`}</div>
    <p class="muted m0">So lange reicht das Kapital unter diesen Annahmen. Insgesamt entnommen: {formatCents(r.totalWithdrawn, { whole: true })}.</p>
    <Chart {build} height={280} label="Liniendiagramm: Kapitalverlauf im Entnahmeplan" />
    <p class="disclaimer">Annahme mit gleichmäßiger Rendite; reale Schwankungen (besonders zu Beginn) können die Reichweite deutlich verkürzen. Steuern nicht berücksichtigt.</p>
  </section>
</div>

<style>.m0 { margin: 0; }</style>
