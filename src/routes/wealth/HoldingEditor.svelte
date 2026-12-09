<script lang="ts">
  import Modal from '../../components/Modal.svelte';
  import AmountInput from '../../components/AmountInput.svelte';
  import { db, save } from '../../lib/session.svelte';
  import { market } from '../../lib/market.svelte';
  import { priceFor } from '../../lib/calc/wealth';
  import { ASSET_CLASSES, FUND_TYPES, type Holding } from '../../lib/types';
  import { formatDate, todayIso } from '../../lib/dates';
  import { formatCents, formatNumber, parseDecimal } from '../../lib/money';
  import { newId } from '../../lib/id';
  import { toast } from '../../lib/toast.svelte';

  let { open = $bindable(false), holding = null }: { open: boolean; holding: Holding | null } = $props();
  let draft: Holding = $state(blank());
  let qtyText = $state('');
  let cost: number | null = $state(null);
  let manual: number | null = $state(null);
  let manualDate = $state(todayIso());
  let yearStart: number | null = $state(null);
  let confirmDelete = $state(false);

  function blank(): Holding {
    return { id: newId(), name: '', symbol: '', assetClass: 'equity_etf', quantity: 0, costBasisCents: null, fundType: 'aktienfonds', distributing: false, manualPrice: null, valueAtYearStartCents: null };
  }

  $effect(() => {
    if (open) {
      draft = holding ? { ...holding } : blank();
      qtyText = draft.quantity ? formatNumber(draft.quantity, 6).replace(/\./g, '') : '';
      cost = draft.costBasisCents;
      manual = draft.manualPrice ? Math.round(draft.manualPrice.cents) : null;
      manualDate = draft.manualPrice?.date ?? todayIso();
      yearStart = draft.valueAtYearStartCents;
      confirmDelete = false;
    }
  });

  const qty = $derived(parseDecimal(qtyText));
  const live = $derived(priceFor({ ...draft, manualPrice: null }, market.data));
  const valid = $derived(!!draft.name.trim() && qty != null && qty >= 0);

  function onClass(v: string) {
    draft.assetClass = v as Holding['assetClass'];
    if (v === 'equity_etf') draft.fundType = 'aktienfonds';
    else if (v === 'bond_etf' || v === 'money_market') draft.fundType = 'sonstige';
    else draft.fundType = 'kein';
  }

  function submit() {
    if (!valid || qty == null) return;
    const wasNew = !db.holdings.some((h) => h.id === draft.id);
    const h: Holding = { ...draft, name: draft.name.trim(), symbol: draft.symbol.trim().toUpperCase(), quantity: qty, costBasisCents: cost, manualPrice: manual != null ? { cents: manual, date: manualDate } : null, valueAtYearStartCents: yearStart };
    const i = db.holdings.findIndex((x) => x.id === h.id);
    if (i >= 0) db.holdings[i] = h; else db.holdings.push(h);
    save('holdings');
    open = false;
    toast(wasNew ? 'Position angelegt.' : 'Position gespeichert.');
  }

  function remove() {
    db.holdings = db.holdings.filter((h) => h.id !== draft.id);
    save('holdings');
    open = false;
  }
</script>

<Modal bind:open title={holding ? 'Position bearbeiten' : 'Position anlegen'}>
  <form class="stack" id="h-form" onsubmit={(e) => { e.preventDefault(); submit(); }}>
    <label class="field"><span>Name</span><input bind:value={draft.name} required autocomplete="off" placeholder="z. B. Welt-ETF" /></label>
    <div class="form-grid">
      <label class="field"><span>Symbol (wie in market.json)</span><input bind:value={draft.symbol} autocapitalize="characters" autocomplete="off" placeholder="optional" /></label>
      <label class="field"><span>Stückzahl</span><input bind:value={qtyText} inputmode="decimal" class="num" required placeholder="z. B. 12,345" /></label>
      <label class="field"><span>Anlageklasse</span>
        <select value={draft.assetClass} onchange={(e) => onClass((e.currentTarget as HTMLSelectElement).value)}>{#each ASSET_CLASSES as c (c.value)}<option value={c.value}>{c.label}</option>{/each}</select>
      </label>
      <label class="field"><span>Fondsart (Steuer)</span>
        <select bind:value={draft.fundType}>{#each FUND_TYPES as f (f.value)}<option value={f.value}>{f.label}</option>{/each}</select>
      </label>
      <AmountInput id="h-cost" label="Einstandswert gesamt (optional)" bind:value={cost} />
      <AmountInput id="h-ys" label="Wert zum Jahresanfang (für Steuer-Schätzung)" bind:value={yearStart} />
    </div>
    <label class="check"><input type="checkbox" bind:checked={draft.distributing} /> <span>Ausschüttend (sonst thesaurierend)</span></label>
    <hr />
    <h3>Kurs</h3>
    {#if live.cents != null}
      <p class="muted m0">Kurs aus Marktdaten: <strong>{formatCents(Math.round(live.cents))}</strong> je Stück{live.currency && live.currency !== 'EUR' ? ` (umgerechnet aus ${live.currency})` : ''}, Stand {formatDate(live.date ?? '')}.</p>
    {:else}
      <p class="muted m0">{draft.symbol ? 'Für dieses Symbol liegt kein Kurs in market.json vor.' : 'Ohne Symbol bitte einen Kurs manuell eintragen.'}</p>
    {/if}
    <div class="form-grid">
      <AmountInput id="h-mp" label="Manueller Kurs je Stück (EUR)" bind:value={manual} />
      <label class="field"><span>Kursdatum</span><input type="date" bind:value={manualDate} /></label>
    </div>
    <small class="muted">Der jüngere von Markt- und manuellem Kurs wird verwendet.</small>
    {#if holding}
      {#if !confirmDelete}<button type="button" class="btn danger" onclick={() => (confirmDelete = true)}>Position löschen</button>
      {:else}<button type="button" class="btn danger" onclick={remove}>Wirklich löschen</button>{/if}
    {/if}
  </form>
  {#snippet footer()}
    <button class="btn" onclick={() => (open = false)}>Abbrechen</button>
    <button class="btn primary" type="submit" form="h-form" disabled={!valid}>Speichern</button>
  {/snippet}
</Modal>

<style>.m0 { margin: 0; }</style>
