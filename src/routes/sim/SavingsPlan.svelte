<script lang="ts">
  import TableScroll from '../../components/TableScroll.svelte';
  import type { ChartConfiguration } from 'chart.js';
  import AmountInput from '../../components/AmountInput.svelte';
  import PercentInput from '../../components/PercentInput.svelte';
  import Chart, { type ChartTheme } from '../../components/Chart.svelte';
  import { db, save } from '../../lib/session.svelte';
  import { market } from '../../lib/market.svelte';
  import { savingsPlan } from '../../lib/calc/simulate';
  import { formatCents } from '../../lib/money';
  import { euroTickCompact } from '../../lib/chartUtil';

  let start: number | null = $state(500000);
  let monthly: number | null = $state(20000);
  let years = $state(20);
  let dynamic = $state(0);
  const sc = db.settings.scenarios ?? market.config.scenarios;
  let s = $state({ vorsichtig: sc.vorsichtig, mittel: sc.mittel, optimistisch: sc.optimistisch, inflation: sc.inflation });

  const names = [['vorsichtig', 'Vorsichtig'], ['mittel', 'Mittel'], ['optimistisch', 'Optimistisch']] as const;
  const runs = $derived(names.map(([k, l]) => ({ k, l, pts: savingsPlan({ start: start ?? 0, monthly: monthly ?? 0, years: Math.max(1, Math.min(60, years || 1)), dynamic, rate: s[k], inflation: s.inflation }) })));

  function saveAssumptions() { db.settings.scenarios = { ...s }; save('settings'); }
  function resetAssumptions() { s = { ...market.config.scenarios }; db.settings.scenarios = null; save('settings'); }

  const build = $derived((t: ChartTheme): ChartConfiguration<'line'> => {
    const cols = [t.text3, t.accentStrong, t.text];
    return {
      type: 'line',
      data: {
        labels: runs[0]!.pts.map((p) => `${p.year} J.`),
        datasets: [
          ...runs.map((r, i) => ({ label: `${r.l} (${(s[r.k] * 100).toLocaleString('de-DE')} %)`, data: r.pts.map((p) => p.nominal), borderColor: cols[i], backgroundColor: cols[i], pointRadius: 0, tension: 0.2, borderWidth: i === 1 ? 2.5 : 1.75 })),
          { label: 'Einzahlungen', data: runs[0]!.pts.map((p) => p.contributions), borderColor: t.text3, borderDash: [5, 5], pointRadius: 0, borderWidth: 1.5 },
        ],
      },
      options: {
        interaction: { mode: 'index', intersect: false },
        scales: { y: { ticks: { callback: euroTickCompact }, grid: { color: t.border } }, x: { grid: { display: false } } },
        plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 10 } }, tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${formatCents(c.raw as number, { whole: true })}` } } },
      },
    };
  });
</script>

<div class="stack">
  <section class="card stack">
    <div class="form-grid">
      <AmountInput id="sp-start" label="Startkapital" bind:value={start} />
      <AmountInput id="sp-m" label="Monatliche Sparrate" bind:value={monthly} />
      <label class="field"><span>Laufzeit: {years} Jahre</span><input type="range" min="1" max="50" bind:value={years} /></label>
      <PercentInput id="sp-dyn" label="Jährliche Dynamik" bind:value={dynamic} min={0} max={20} />
    </div>
    <details>
      <summary>Annahmen bearbeiten (Rendite-Szenarien und Inflation)</summary>
      <div class="form-grid assumptions">
        <PercentInput id="sc-v" label="Vorsichtig p. a." bind:value={s.vorsichtig} />
        <PercentInput id="sc-m" label="Mittel p. a." bind:value={s.mittel} />
        <PercentInput id="sc-o" label="Optimistisch p. a." bind:value={s.optimistisch} />
        <PercentInput id="sc-i" label="Inflation p. a." bind:value={s.inflation} />
      </div>
      <div class="row"><button class="btn small" onclick={saveAssumptions}>Als meine Annahmen speichern</button><button class="btn ghost small" onclick={resetAssumptions}>Auf Standard (config.json) zurücksetzen</button></div>
    </details>
    <div class="notice">Rendite-Szenarien sind <strong>Annahmen, keine Prognosen</strong>. Tatsächliche Renditen schwanken stark; Kosten und Steuern sind nicht berücksichtigt. Verzinsung monatlich (Zinssatz ÷ 12), Einzahlung jeweils am Monatsende.</div>
  </section>
  <section class="card"><Chart {build} height={320} label="Liniendiagramm: Sparplan-Entwicklung in drei Szenarien plus Einzahlungssumme" /></section>
  <section class="card">
    <TableScroll label="Ergebnisse je Szenario">
    <table class="table">
      <thead><tr><th>Szenario</th><th class="r">Endwert nominal</th><th class="r">real (inflationsbereinigt)</th><th class="r">Einzahlungen</th><th class="r">Ertrag</th></tr></thead>
      <tbody>{#each runs as r (r.k)}{@const e = r.pts.at(-1)!}<tr><td>{r.l} ({(s[r.k] * 100).toLocaleString('de-DE')} %)</td><td class="r num">{formatCents(e.nominal, { whole: true })}</td><td class="r num">{formatCents(e.real, { whole: true })}</td><td class="r num">{formatCents(e.contributions, { whole: true })}</td><td class="r num">{formatCents(e.nominal - e.contributions, { whole: true })}</td></tr>{/each}</tbody>
    </table>
    </TableScroll>
  </section>
</div>

<style>.assumptions { margin: var(--s-3) 0; } summary { cursor: pointer; font-weight: 550; min-height: 32px; }</style>
