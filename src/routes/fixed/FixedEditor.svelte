<script lang="ts">
  import Modal from '../../components/Modal.svelte';
  import AmountInput from '../../components/AmountInput.svelte';
  import CategorySelect from '../../components/CategorySelect.svelte';
  import AccountSelect from '../../components/AccountSelect.svelte';
  import { db, save } from '../../lib/session.svelte';
  import { INTERVALS, type FixedCost, type Interval } from '../../lib/types';
  import { monthName } from '../../lib/dates';
  import { newId } from '../../lib/id';
  import { toast } from '../../lib/toast.svelte';

  let { open = $bindable(false), item = null, preset = null, onsaved }:
    { open: boolean; item: FixedCost | null; preset?: Partial<FixedCost> | null; onsaved?: (f: FixedCost) => void } = $props();

  let draft: FixedCost = $state(blank());
  let amount: number | null = $state(null);
  let confirmDelete = $state(false);

  function blank(): FixedCost {
    return { id: newId(), name: '', amountCents: 0, direction: 'expense', interval: 1, dueDay: 1, dueMonth: 1, categoryId: null, accountId: null, endDate: null, noticePeriod: '', note: '', active: true };
  }

  $effect(() => {
    if (open) {
      draft = item ? { ...item } : { ...blank(), ...(preset ?? {}) };
      amount = draft.amountCents || null;
      confirmDelete = false;
    }
  });

  const isNew = $derived(!db.fixedCosts.some((f) => f.id === draft.id));
  const valid = $derived(!!draft.name.trim() && amount != null && amount > 0 && draft.dueDay >= 1 && draft.dueDay <= 31);

  function submit() {
    if (!valid || amount == null) return;
    const wasNew = isNew;
    const f: FixedCost = { ...draft, name: draft.name.trim(), amountCents: amount, interval: Number(draft.interval) as Interval, dueDay: Number(draft.dueDay), dueMonth: Number(draft.dueMonth), endDate: draft.endDate || null };
    const i = db.fixedCosts.findIndex((x) => x.id === f.id);
    if (i >= 0) db.fixedCosts[i] = f; else db.fixedCosts.push(f);
    save('fixedCosts');
    open = false;
    toast(wasNew ? 'Eintrag angelegt.' : 'Eintrag gespeichert.');
    onsaved?.(f);
  }

  function remove() {
    db.fixedCosts = db.fixedCosts.filter((f) => f.id !== draft.id);
    save('fixedCosts');
    open = false;
  }
</script>

<Modal bind:open title={isNew ? 'Fixkosten/Vertrag anlegen' : 'Fixkosten/Vertrag bearbeiten'}>
  <form class="stack" id="fc-form" onsubmit={(e) => { e.preventDefault(); submit(); }}>
    <div class="segmented" role="group" aria-label="Art">
      <button type="button" aria-pressed={draft.direction === 'expense'} onclick={() => (draft.direction = 'expense')}>Ausgabe</button>
      <button type="button" aria-pressed={draft.direction === 'income'} onclick={() => (draft.direction = 'income')}>Einnahme</button>
    </div>
    <label class="field"><span>Name</span><input bind:value={draft.name} required autocomplete="off" placeholder="z. B. Miete, Haftpflicht, Gehalt" /></label>
    <div class="form-grid">
      <AmountInput id="fc-amt" label="Betrag je Zahlung" bind:value={amount} required />
      <label class="field"><span>Intervall</span>
        <select bind:value={draft.interval}>{#each INTERVALS as i (i.value)}<option value={i.value}>{i.label}</option>{/each}</select>
      </label>
      <label class="field"><span>Fällig am Tag</span><input type="number" min="1" max="31" inputmode="numeric" bind:value={draft.dueDay} /></label>
      {#if Number(draft.interval) !== 1}
        <label class="field"><span>Erste Fälligkeit im Jahr</span>
          <select bind:value={draft.dueMonth}>{#each Array.from({ length: 12 }, (_, i) => i + 1) as m (m)}<option value={m}>{monthName(m)}</option>{/each}</select>
        </label>
      {/if}
      <CategorySelect id="fc-cat" bind:value={draft.categoryId} />
      <AccountSelect id="fc-acc" bind:value={draft.accountId} allowEmpty />
      <label class="field"><span>Laufzeitende (optional)</span><input type="date" bind:value={draft.endDate} /></label>
      <label class="field"><span>Kündigungsfrist (optional)</span><input bind:value={draft.noticePeriod} placeholder="z. B. 3 Monate zum Laufzeitende" /></label>
    </div>
    <label class="field"><span>Notiz</span><textarea rows="2" bind:value={draft.note}></textarea></label>
    <label class="check"><input type="checkbox" bind:checked={draft.active} /> <span>Aktiv</span></label>
    {#if !isNew}
      {#if !confirmDelete}<button type="button" class="btn danger" onclick={() => (confirmDelete = true)}>Löschen</button>
      {:else}<button type="button" class="btn danger" onclick={remove}>Wirklich löschen</button>{/if}
    {/if}
  </form>
  {#snippet footer()}
    <button class="btn" onclick={() => (open = false)}>Abbrechen</button>
    <button class="btn primary" type="submit" form="fc-form" disabled={!valid}>Speichern</button>
  {/snippet}
</Modal>
