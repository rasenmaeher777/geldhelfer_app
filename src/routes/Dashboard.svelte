<script lang="ts">
  import type { ChartConfiguration } from 'chart.js';
  import PageHeader from '../components/PageHeader.svelte';
  import Amount from '../components/Amount.svelte';
  import EmptyState from '../components/EmptyState.svelte';
  import Icon from '../components/Icon.svelte';
  import AssistantCard from '../components/AssistantCard.svelte';
  import Chart, { type ChartTheme } from '../components/Chart.svelte';
  import { allTx, db, save } from '../lib/session.svelte';
  import { emergencyStatus, livingFor } from '../lib/calc/summary';
  import { monthFlows, savingsRate } from '../lib/calc/livingCosts';
  import { makeSnapshot, netWorth } from '../lib/calc/wealth';
  import { assistantSteps, giroAccounts, monthEnd } from '../lib/views';
  import { market, marketAgeDays } from '../lib/market.svelte';
  import { addMonths, currentMonth, formatMonth, todayIso } from '../lib/dates';
  import { formatCents, formatNumber, formatPercent } from '../lib/money';
  import { euroTickCompact } from '../lib/chartUtil';
  import { href } from '../lib/router.svelte';

  const today = todayIso();
  const cm = currentMonth();
  const txs = $derived(allTx());
  const living = $derived(livingFor(db, txs, today));
  const em = $derived(emergencyStatus(db, txs, living));
  const nw = $derived(netWorth(db, txs, market.data));
  const rateNow = $derived(savingsRate(monthFlows(txs, db.categories, cm)));
  const ratePrev = $derived(savingsRate(monthFlows(txs, db.categories, addMonths(cm, -1))));
  const steps = $derived(assistantSteps(db, txs, living, em, today));
  const me = $derived(monthEnd(db, txs, living, today));
  const age = $derived(marketAgeDays(market.data, today));
  const empty = $derived(!txs.length && !db.fixedCosts.length && !db.accounts.length);

  // Nettovermögen-Schnappschuss beim ersten Öffnen eines Monats
  $effect(() => {
    if (!market.loaded) return;
    if ((db.accounts.length || db.holdings.length) && !db.balances.snapshots.some((s) => s.month === cm)) {
      db.balances.snapshots.push(makeSnapshot(db, $state.snapshot(txs), market.data, cm));
      save('balances');
    }
  });

  const history = $derived([
    ...db.balances.snapshots.filter((s) => s.month !== cm).sort((a, b) => (a.month < b.month ? -1 : 1)).slice(-11).map((s) => ({ m: s.month, v: s.netWorthCents })),
    { m: cm, v: nw.netWorth },
  ]);

  const sparkBuild = $derived((t: ChartTheme): ChartConfiguration<'line'> => ({
    type: 'line',
    data: { labels: history.map((h) => formatMonth(h.m, true)), datasets: [{ data: history.map((h) => h.v), borderColor: t.accentStrong, backgroundColor: t.accent + '26', fill: true, tension: 0.3, pointRadius: history.length < 3 ? 3 : 0 }] },
    options: {
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => formatCents(c.raw as number) } } },
      scales: { x: { display: false }, y: { display: false, ticks: { callback: euroTickCompact } } },
    },
  }));
</script>

<PageHeader title="Übersicht" subtitle={formatMonth(cm)} />

{#if empty}
  <div class="card"><EmptyState icon="sparkle" title="Willkommen bei Geldhelfer" text="Lege zuerst deine Konten an und importiere dann eine CSV-Datei deiner Bank. Alles wird auf diesem Gerät verschlüsselt.">
    <a class="btn primary" href={href('/wealth/accounts')}>Konto anlegen</a>
    <a class="btn" href={href('/import')}>CSV importieren</a>
  </EmptyState></div>
{:else}
  <div class="stack">
    {#if age != null && age > 4}
      <div class="notice warn">Die Marktdaten sind {age} Tage alt (Stand {new Date(market.data!.updated).toLocaleDateString('de-DE')}). Depotwerte können abweichen.</div>
    {/if}
    <div class="grid cols-3">
      <a class="card kpi-card main" href={href('/living')}>
        <div class="card-title">Lebenshaltungskosten pro Monat</div>
        <div class="kpi">{#if living.living}<Amount cents={living.living} colored={false} />{:else}–{/if}</div>
        <div class="split">
          <span>Fixkosten <strong><Amount cents={living.fixedMonthly} colored={false} /></strong></span>
          <span>Variabel <strong><Amount cents={living.variableMonthly} colored={false} /></strong></span>
        </div>
        {#if living.fewData}<small class="warning-text">Erst {living.monthsWithData} {living.monthsWithData === 1 ? 'Monat' : 'Monate'} mit Daten</small>{/if}
        <span class="more">Herleitung <Icon name="chevron-right" size={16} /></span>
      </a>

      <div class="card kpi-card">
        <div class="card-title">Freie Sparrate pro Monat</div>
        <div class="kpi"><Amount cents={living.freeSavings} class={living.freeSavings < 0 ? 'negative' : ''} /></div>
        <div class="kpi-sub">Ø Nettoeinnahmen <Amount cents={living.incomeAvg} colored={false} />{living.incomeFromContracts ? ' (aus Verträgen)' : ''} − Lebenshaltung</div>
      </div>

      <div class="card kpi-card">
        <div class="card-title">Notgroschen</div>
        {#if !em.hasAccounts}
          <p class="muted m0">Markiere ein Konto als „zählt zum Notgroschen“, um den Fortschritt zu sehen.</p>
          <a class="btn small self-start" href={href('/wealth/accounts')}>Konten öffnen</a>
        {:else}
          <div class="kpi"><Amount cents={em.current} colored={false} /></div>
          <div class="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(em.progress * 100)} aria-label="Notgroschen-Fortschritt"><div style:width="{em.progress * 100}%"></div></div>
          <div class="kpi-sub">Ziel <Amount cents={em.target} colored={false} /> ({db.settings.emergencyFactor} × Lebenshaltung) · {formatPercent(em.progress)}</div>
        {/if}
        {#if em.reachMonths != null}<div class="kpi-sub">Reichweite: <strong>{formatNumber(em.reachMonths, 1)} Monate</strong></div>{/if}
      </div>

      <a class="card kpi-card" href={href('/wealth/history')}>
        <div class="card-title">Nettovermögen</div>
        <div class="kpi"><Amount cents={nw.netWorth} colored={false} /></div>
        <div class="kpi-sub">Konten + Depot <Amount cents={nw.assets} colored={false} />{#if nw.liabilities} · Verbindlichkeiten <Amount cents={nw.liabilities} />{/if}</div>
        {#if history.length > 1}<Chart build={sparkBuild} height={70} label="Verlauf des Nettovermögens" />{/if}
      </a>

      <div class="card kpi-card">
        <div class="card-title">Sparquote</div>
        <div class="kpi">{formatPercent(rateNow)}</div>
        <div class="kpi-sub">{formatMonth(cm)} (bisher) · {formatMonth(addMonths(cm, -1))}: <strong>{formatPercent(ratePrev)}</strong></div>
        <a class="more" href={href('/budget')}>Budget <Icon name="chevron-right" size={16} /></a>
      </div>

      <a class="card kpi-card" href={href('/forecast')}>
        <div class="card-title">Kontostand am Monatsende</div>
        {#if giroAccounts(db).length}
          <div class="kpi"><Amount cents={me.endBalance} colored={false} class={me.endBalance < 0 ? 'negative' : ''} /></div>
          <div class="kpi-sub">Girokonten heute <Amount cents={me.startBalance} colored={false} /> · noch fällig <Amount cents={me.pendingIncome + me.pendingExpenses} signed /></div>
        {:else}
          <p class="muted m0">Lege ein Girokonto mit Kontostand an.</p>
        {/if}
        <span class="more">Prognose <Icon name="chevron-right" size={16} /></span>
      </a>
    </div>

    <AssistantCard {steps} />
  </div>
{/if}

<style>
  .kpi-card { display: flex; flex-direction: column; gap: var(--s-2); text-decoration: none; }
  a.kpi-card:hover { border-color: var(--text-3); }
  .main { border-top: 3px solid var(--accent); }
  .split { display: flex; gap: var(--s-4); flex-wrap: wrap; color: var(--text-2); font-size: 0.9rem; }
  .more { display: inline-flex; align-items: center; gap: 2px; color: var(--text-2); font-size: 0.85rem; margin-top: auto; text-decoration: none; min-height: 32px; align-self: flex-start; }
  .m0 { margin: 0; }
  .self-start { align-self: flex-start; }
</style>
