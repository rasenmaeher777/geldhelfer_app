<script lang="ts">
  import PageHeader from '../components/PageHeader.svelte';
  import Amount from '../components/Amount.svelte';
  import EmptyState from '../components/EmptyState.svelte';
  import Icon from '../components/Icon.svelte';
  import { allTx, db } from '../lib/session.svelte';
  import { emergencyStatus, livingFor } from '../lib/calc/summary';
  import { formatNumber, formatPercent } from '../lib/money';
  import { href } from '../lib/router.svelte';

  const txs = $derived(allTx());
  const living = $derived(livingFor(db, txs));
  const em = $derived(emergencyStatus(db, txs, living));
  const empty = $derived(!txs.length && !db.fixedCosts.length && !db.accounts.length);
</script>

<PageHeader title="Übersicht" />

{#if empty}
  <div class="card"><EmptyState icon="sparkle" title="Willkommen bei Geldhelfer" text="Lege zuerst deine Konten an und importiere dann eine CSV-Datei deiner Bank. Alles wird auf diesem Gerät verschlüsselt.">
    <a class="btn primary" href={href('/wealth/accounts')}>Konto anlegen</a>
    <a class="btn" href={href('/import')}>CSV importieren</a>
  </EmptyState></div>
{:else}
  <div class="grid cols-3">
    <a class="card kpi-card main" href={href('/living')}>
      <div class="card-title">Lebenshaltungskosten pro Monat</div>
      <div class="kpi">{#if living.living}<Amount cents={living.living} colored={false} />{:else}–{/if}</div>
      <div class="split">
        <span>Fixkosten <strong><Amount cents={living.fixedMonthly} colored={false} /></strong></span>
        <span>Variabel <strong><Amount cents={living.variableMonthly} colored={false} /></strong></span>
      </div>
      {#if living.fewData}<small class="warning-text">Erst {living.monthsWithData} Monate mit Daten</small>{/if}
      <span class="more">Herleitung <Icon name="chevron-right" size={16} /></span>
    </a>

    <div class="card kpi-card">
      <div class="card-title">Freie Sparrate pro Monat</div>
      <div class="kpi"><Amount cents={living.freeSavings} /></div>
      <div class="kpi-sub">Ø Nettoeinnahmen <Amount cents={living.incomeAvg} colored={false} />{living.incomeFromContracts ? ' (aus Verträgen)' : ''} − Lebenshaltung</div>
    </div>

    <div class="card kpi-card">
      <div class="card-title">Notgroschen</div>
      {#if !em.hasAccounts}
        <p class="muted">Markiere ein Konto als „zählt zum Notgroschen“, um den Fortschritt zu sehen.</p>
        <a class="btn small" href={href('/wealth/accounts')}>Konten öffnen</a>
      {:else}
        <div class="kpi"><Amount cents={em.current} colored={false} /></div>
        <div class="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(em.progress * 100)} aria-label="Notgroschen-Fortschritt"><div style:width="{em.progress * 100}%"></div></div>
        <div class="kpi-sub">Ziel <Amount cents={em.target} colored={false} /> ({db.settings.emergencyFactor} × Lebenshaltung) · {formatPercent(em.progress)}</div>
      {/if}
      {#if em.reachMonths != null}<div class="kpi-sub">Reichweite: <strong>{formatNumber(em.reachMonths, 1)} Monate</strong> (liquides Vermögen ÷ Lebenshaltung)</div>{/if}
    </div>
  </div>
{/if}

<style>
  .kpi-card { display: flex; flex-direction: column; gap: var(--s-2); text-decoration: none; }
  .main { border-top: 3px solid var(--accent); }
  .main:hover { border-color: var(--accent); }
  .split { display: flex; gap: var(--s-4); flex-wrap: wrap; color: var(--text-2); font-size: 0.9rem; }
  .more { display: inline-flex; align-items: center; gap: 2px; color: var(--text-2); font-size: 0.85rem; margin-top: auto; }
</style>
