<script lang="ts">
  import InfoTip from '../../components/InfoTip.svelte';
  import Amount from '../../components/Amount.svelte';
  import EmptyState from '../../components/EmptyState.svelte';
  import Icon from '../../components/Icon.svelte';
  import HoldingEditor from './HoldingEditor.svelte';
  import { db } from '../../lib/session.svelte';
  import { market } from '../../lib/market.svelte';
  import { holdingValue, priceFor } from '../../lib/calc/wealth';
  import { ASSET_CLASSES, type Holding } from '../../lib/types';
  import { formatDate } from '../../lib/dates';
  import { formatCents, formatNumber, formatPercent } from '../../lib/money';

  let open = $state(false);
  let editing: Holding | null = $state(null);
  const rows = $derived(db.holdings.map((h) => ({ h, p: priceFor(h, market.data), v: holdingValue(h, market.data) })));
  const total = $derived(rows.reduce((s, r) => s + (r.v ?? 0), 0));
  const cost = $derived(rows.reduce((s, r) => s + (r.h.costBasisCents ?? 0), 0));
  const withCost = $derived(rows.filter((r) => r.h.costBasisCents != null && r.v != null));
  const gain = $derived(withCost.reduce((s, r) => s + r.v! - r.h.costBasisCents!, 0));
  const missing = $derived(rows.filter((r) => r.v == null).length);
  const cls = (c: string) => ASSET_CLASSES.find((x) => x.value === c)?.label ?? c;
  function edit(h: Holding | null) { editing = h; open = true; }
</script>

<div class="stack">
  <div class="grid cols-3">
    <div class="card"><div class="card-title">Depotwert</div><div class="kpi"><Amount cents={total} colored={false} /></div>
      {#if missing}<small class="warning-text">{missing} Position(en) ohne Kurs</small>{/if}</div>
    <div class="card"><div class="card-title">Einstandswert</div><div class="kpi"><Amount cents={cost} colored={false} /></div></div>
    <div class="card"><div class="card-title">Gewinn/Verlust (mit Einstand)</div><div class="kpi"><Amount cents={gain} signed class={gain < 0 ? 'negative' : ''} /></div>
      {#if withCost.length}<small class="muted">{formatPercent(gain / Math.max(1, withCost.reduce((s, r) => s + r.h.costBasisCents!, 0)))}</small>{/if}</div>
  </div>
  <div class="row between">
    <h2 class="m0">Positionen<InfoTip id="etf" /></h2>
    <button class="btn primary" onclick={() => edit(null)}><Icon name="plus" size={18} /> Position</button>
  </div>
  {#if !rows.length}
    <div class="card"><EmptyState icon="coin" title="Noch keine Wertpapiere" text="Trage deine ETFs, Aktien oder sonstigen Positionen mit Stückzahl ein. Kurse kommen aus den täglichen Marktdaten oder werden manuell gepflegt." >
      <button class="btn primary" onclick={() => edit(null)}>Erste Position anlegen</button>
    </EmptyState></div>
  {:else}
    <div class="card">
      <ul class="list">
        {#each rows as { h, p, v } (h.id)}
          <li><button class="item" onclick={() => edit(h)}>
            <span class="grow">
              <strong>{h.name}</strong>
              <small class="muted d-block">{cls(h.assetClass)}{h.symbol ? ` · ${h.symbol}` : ''} · {formatNumber(h.quantity, 4)} Stk.
                {#if p.cents != null} · {formatCents(Math.round(p.cents))} ({p.source === 'manual' ? 'manuell' : 'Markt'}, {formatDate(p.date ?? '')}){/if}</small>
            </span>
            {#if v != null}<Amount cents={v} colored={false} />{:else}<span class="chip">Kurs fehlt</span>{/if}
            <Icon name="chevron-right" />
          </button></li>
        {/each}
      </ul>
    </div>
  {/if}
  <p class="disclaimer">Kurse stammen aus der öffentlich abgerufenen market.json (werktags aktualisiert) und werden über EZB-Referenzkurse in Euro umgerechnet. Stückzahlen verlassen dein Gerät nur verschlüsselt.</p>
</div>

<HoldingEditor bind:open holding={editing} />

<style>
  .m0 { margin: 0; }
  .item { all: unset; box-sizing: border-box; display: flex; gap: var(--s-3); align-items: center; width: 100%; min-height: 56px; padding: var(--s-2) 0; cursor: pointer; }
  .item:focus-visible { outline: 2px solid var(--accent); border-radius: 8px; }
  .d-block { display: block; }
</style>
