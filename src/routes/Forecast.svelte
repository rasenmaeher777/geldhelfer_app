<script lang="ts">
  import TableScroll from '../components/TableScroll.svelte';
  import type { ChartConfiguration } from 'chart.js';
  import PageHeader from '../components/PageHeader.svelte';
  import InfoTip from '../components/InfoTip.svelte';
  import PageIntro from '../components/PageIntro.svelte';
  import Amount from '../components/Amount.svelte';
  import Chart, { type ChartTheme } from '../components/Chart.svelte';
  import EmptyState from '../components/EmptyState.svelte';
  import Icon from '../components/Icon.svelte';
  import { allTx, db, save } from '../lib/session.svelte';
  import { emergencyStatus, livingFor } from '../lib/calc/summary';
  import { forecastYear } from '../lib/calc/forecast';
  import { giroAccounts, goalViews, monthEnd } from '../lib/views';
  import { addMonths, currentMonth, formatMonth, todayIso } from '../lib/dates';
  import { formatCents } from '../lib/money';
  import { euroTickCompact } from '../lib/chartUtil';
  import { href } from '../lib/router.svelte';

  const today = todayIso();
  const txs = $derived(allTx());
  const living = $derived(livingFor(db, txs, today));
  const em = $derived(emergencyStatus(db, txs, living));
  const me = $derived(monthEnd(db, txs, living, today));
  const goalsMonthly = $derived(goalViews(db, txs, em, today).reduce((s, v) => s + (v.monthly ?? 0), 0));
  const year = $derived(forecastYear({
    startMonth: addMonths(currentMonth(), 1),
    startBalance: me.endBalance,
    fixedCosts: db.fixedCosts,
    categories: db.categories,
    variableMonthly: living.variableMonthly,
    plannedSavings: db.settings.includeGoalsInForecast ? goalsMonthly : 0,
  }));

  const build = $derived((t: ChartTheme): ChartConfiguration<'line'> => ({
    type: 'line',
    data: {
      labels: year.rows.map((r) => formatMonth(r.month, true)),
      datasets: [{
        label: 'Kontostand', data: year.rows.map((r) => r.balance), borderColor: t.accentStrong, backgroundColor: t.accent + '22',
        fill: { target: { value: 0 }, above: t.accent + '22', below: t.negative + '33' }, tension: 0.25, pointRadius: 3, pointBackgroundColor: t.accentStrong,
      }],
    },
    options: {
      scales: { y: { ticks: { callback: euroTickCompact }, grid: { color: t.border } }, x: { grid: { display: false } } },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => formatCents(c.raw as number) } } },
    },
  }));
</script>

<PageHeader title="Prognose" eyebrow="Was plane ich?" info="prognose" subtitle="Was kommt in den nächsten Wochen und Monaten auf dein Konto zu?" />

<PageIntro id="forecast" icon="trending" tone="accent">
  <p>Die Prognose rechnet aus deinen <strong>Fixkosten</strong>, regelmäßigen <strong>Einnahmen</strong> und deinen <strong>durchschnittlichen Alltagsausgaben</strong> der letzten Monate voraus. So siehst du früh, ob das Konto am Monatsende reicht und in welchen Monaten große Jahreszahlungen anstehen. Je vollständiger deine Fixkosten, desto genauer die Prognose.</p>
</PageIntro>

{#if !giroAccounts(db).length && !db.fixedCosts.length}
  <div class="card"><EmptyState icon="trending" title="Noch keine Grundlage" text="Lege ein Girokonto mit Kontostand sowie deine Fixkosten und Einnahmen an.">
    <a class="btn primary" href={href('/fixed')}>Fixkosten pflegen</a>
  </EmptyState></div>
{:else}
  <div class="stack">
    <section class="card stack">
      <h2>Bis Monatsende ({formatMonth(currentMonth())})</h2>
      <div class="grid cols-3">
        <div><div class="card-title">Girokonten heute</div><div class="kpi"><Amount cents={me.startBalance} /></div></div>
        <div><div class="card-title">Erwartet am Monatsende<InfoTip id="monatsende" size="sm" /></div><div class="kpi"><Amount cents={me.endBalance} class={me.endBalance < 0 ? 'negative' : ''} /></div></div>
        <div class="stack-sm small">
          <div class="row between"><span class="muted">Noch fällige Einnahmen</span><Amount cents={me.pendingIncome} /></div>
          <div class="row between"><span class="muted">Noch fällige Fixkosten</span><Amount cents={me.pendingExpenses} /></div>
          <div class="row between"><span class="muted">Variable Ausgaben (Rest, {me.restDays} Tage)</span><Amount cents={-me.remainingVariable} /></div>
          <div class="row between"><span class="muted">Bereits variabel ausgegeben</span><Amount cents={-me.variableSpent} colored={false} /></div>
        </div>
      </div>
      {#if me.pending.length}
        <details><summary>Noch fällig in diesem Monat ({me.pending.length})</summary>
          <ul class="list">{#each me.pending as p (p.id)}<li class="row between pi"><span>{p.day}. – {p.name}</span><Amount cents={p.amount} /></li>{/each}</ul>
        </details>
      {/if}
    </section>

    <section class="card stack">
      <div class="row between">
        <h2>Nächste 12 Monate</h2>
        <label class="check"><input type="checkbox" bind:checked={db.settings.includeGoalsInForecast} onchange={() => save('settings')} /> <span>Sparziel-Raten ({formatCents(goalsMonthly, { whole: true })}/Monat) als Abfluss</span></label>
      </div>
      {#if year.negativeMonths.length}
        <div class="notice error" role="alert"><Icon name="alert" size={16} /> Achtung: In {year.negativeMonths.map((m) => formatMonth(m)).join(', ')} rutscht der Kontostand voraussichtlich ins Minus.</div>
      {/if}
      {#each year.hints as h (h)}<div class="notice warn">{h}.</div>{/each}
      <Chart {build} height={300} label="Liniendiagramm: erwarteter Kontostand der nächsten 12 Monate" />
      <TableScroll label="Prognose je Monat">
        <table class="table">
          <thead><tr><th>Monat</th><th class="r">Einnahmen</th><th class="r">Fixkosten</th><th class="r">Variabel</th><th class="r">Sparen</th><th class="r">Kontostand</th></tr></thead>
          <tbody>
            {#each year.rows as r (r.month)}
              <tr>
                <td>{formatMonth(r.month, true)}{#if r.big.length} <span class="chip accent" title={r.big.map((b) => b.name).join(', ')}>Jahreszahlung</span>{/if}</td>
                <td class="r"><Amount cents={r.income} /></td>
                <td class="r"><Amount cents={-r.fixed} /></td>
                <td class="r"><Amount cents={-r.variable} /></td>
                <td class="r"><Amount cents={-r.saving} /></td>
                <td class="r"><strong><Amount cents={r.balance} colored={false} class={r.balance < 0 ? 'negative' : ''} /></strong></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </TableScroll>
      <p class="disclaimer">Annahme: Einnahmen und Fixkosten laut deinen Verträgen, variable Ausgaben = Ø der letzten {db.settings.monthsWindow} Monate. Startwert ist der erwartete Stand der Girokonten am Monatsende.</p>
    </section>
  </div>
{/if}

<style>
  .small { font-size: 0.9rem; }
  .pi { padding: 6px 0; }
  .notice :global(svg) { display: inline; vertical-align: -3px; }
</style>
