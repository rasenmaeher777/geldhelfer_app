<script lang="ts">
  import TableScroll from '../components/TableScroll.svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import InfoTip from '../components/InfoTip.svelte';
  import PageIntro from '../components/PageIntro.svelte';
  import Amount from '../components/Amount.svelte';
  import EmptyState from '../components/EmptyState.svelte';
  import { allTx, db } from '../lib/session.svelte';
  import { livingFor } from '../lib/calc/summary';
  import { NO_CATEGORY_CONTRACT } from '../lib/calc/livingCosts';
  import { categoryById } from '../lib/lookup';
  import { formatMonth } from '../lib/dates';
  import { formatPercent } from '../lib/money';
  import { href } from '../lib/router.svelte';

  const r = $derived(livingFor(db, allTx()));
  const name = (id: string | null) => id === NO_CATEGORY_CONTRACT ? 'Verträge ohne Kategorie' : (categoryById(db, id)?.name ?? 'Unkategorisiert');
</script>

<PageHeader title="Lebenshaltungskosten" eyebrow="Was plane ich?" info="lebenshaltung" subtitle="Was kostet dein Leben im Durchschnitt pro Monat?" />

<PageIntro id="living" icon="living" tone="accent">
  <p>Die App bildet den <strong>Durchschnitt der letzten vollen Monate</strong>: Fixkosten (aus deinen Verträgen oder Buchungen) plus variable Ausgaben. Sparen und Umbuchungen zählen nicht. Daraus ergeben sich dein Notgroschen-Ziel und was jeden Monat übrig bleibt. Die Tabelle zeigt, welche Kategorie wie viel ausmacht – und ob sie gestiegen ist.</p>
</PageIntro>

<div class="stack">
  <section class="grid cols-3">
    <div class="card accent-card"><div class="card-title">Lebenshaltung pro Monat<InfoTip id="lebenshaltung" size="sm" /></div><div class="kpi"><Amount cents={r.living} colored={false} /></div></div>
    <div class="card"><div class="card-title">Fixkosten<InfoTip id="fixkosten" size="sm" /></div><div class="kpi"><Amount cents={r.fixedMonthly} colored={false} /></div>
      <div class="kpi-sub">Verträge <Amount cents={r.fixedFromContracts} colored={false} />{#if r.fixedFromAverages} · Ø ohne Vertrag <Amount cents={r.fixedFromAverages} colored={false} />{/if}</div></div>
    <div class="card"><div class="card-title">Variabel (Ø)<InfoTip id="variabel" size="sm" /></div><div class="kpi"><Amount cents={r.variableMonthly} colored={false} /></div></div>
  </section>

  <div class="notice">
    Zeitraum: {formatMonth(r.window[0]!)} – {formatMonth(r.window[r.window.length - 1]!)} ({db.settings.monthsWindow} volle Monate, davon {r.monthsWithData} mit Daten; Monate ohne Daten zählen nicht).
    Fixkosten stammen aus deinen <a href={href('/fixed')}>Verträgen</a>; Buchungen in Kategorien mit Vertrag werden nicht zusätzlich gemittelt.
    Für Fixkosten-Kategorien ohne Vertrag fließt der Durchschnitt der Buchungen ein. Unkategorisierte Ausgaben zählen als variabel; Sparen und Umbuchungen zählen nicht.
  </div>
  {#if r.fewData}<div class="notice warn">Es liegen erst Daten aus {r.monthsWithData} {r.monthsWithData === 1 ? 'Monat' : 'Monaten'} vor – der Durchschnitt ist noch wenig aussagekräftig (empfohlen: mindestens 3).</div>{/if}

  {#if !r.rows.length}
    <div class="card"><EmptyState icon="living" title="Noch keine Daten" text="Importiere Buchungen der letzten Monate oder lege Fixkosten an.">
      <a class="btn primary" href={href('/import')}>CSV importieren</a>
    </EmptyState></div>
  {:else}
    <section class="card">
      <TableScroll label="Lebenshaltung je Kategorie">
        <table class="table">
          <thead><tr><th>Kategorie</th><th>Art</th><th class="r">Ø/Monat</th><th class="r">Anteil</th><th class="r">Trend</th></tr></thead>
          <tbody>
            {#each r.rows as row (row.categoryId ?? 'none')}
              <tr>
                <td><span class="dot" style:background={categoryById(db, row.categoryId)?.color ?? 'var(--text-3)'}></span> {name(row.categoryId)}</td>
                <td><small class="muted">{row.type === 'fixed' ? (row.fromContracts ? 'Fix (Vertrag)' : 'Fix (Ø)') : 'Variabel'}</small></td>
                <td class="r"><Amount cents={row.avg} colored={false} /></td>
                <td class="r num">{formatPercent(row.share)}</td>
                <td class="r num">
                  {#if row.trend == null}<span class="faint">–</span>
                  {:else}<span class:negative={row.trend > 0.05} class:positive={row.trend < -0.05}>{row.trend > 0 ? '▲' : row.trend < 0 ? '▼' : '•'} {formatPercent(Math.abs(row.trend))}</span>{/if}
                </td>
              </tr>
            {/each}
          </tbody>
          <tfoot><tr><th colspan="2">Summe</th><th class="r"><Amount cents={r.living} colored={false} /></th><th class="r">100 %</th><th></th></tr></tfoot>
        </table>
      </TableScroll>
      <p class="disclaimer">Trend: Veränderung gegenüber den {db.settings.monthsWindow} Monaten davor (▲ teurer, ▼ günstiger).</p>
    </section>
  {/if}
</div>

<style>
  .accent-card { border-top: 3px solid var(--accent); }
  tfoot th { border-top: 2px solid var(--border); padding: var(--s-2); }
</style>
