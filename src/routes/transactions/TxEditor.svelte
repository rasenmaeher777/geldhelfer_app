<script lang="ts">
  import Modal from '../../components/Modal.svelte';
  import AmountInput from '../../components/AmountInput.svelte';
  import CategorySelect from '../../components/CategorySelect.svelte';
  import AccountSelect from '../../components/AccountSelect.svelte';
  import { db, deleteTx, updateTx } from '../../lib/session.svelte';
  import { todayIso } from '../../lib/dates';
  import { newId } from '../../lib/id';
  import type { Tx } from '../../lib/types';
  import { toast } from '../../lib/toast.svelte';

  let { open = $bindable(false), tx = null, defaultDate }: { open: boolean; tx: Tx | null; defaultDate?: string } = $props();

  let draft: Tx = $state(blank());
  let direction = $state<'out' | 'in'>('out');
  let abs: number | null = $state(null);
  let confirmDelete = $state(false);
  let originalDate = '';

  function blank(): Tx {
    return { id: newId(), date: defaultDate ?? todayIso(), amount: 0, accountId: db.accounts.find((a) => !a.archived)?.id ?? '', categoryId: null, label: '', note: '', manual: true };
  }

  $effect(() => {
    if (open) {
      draft = tx ? { ...tx } : blank();
      originalDate = draft.date;
      direction = draft.amount > 0 ? 'in' : 'out';
      abs = tx ? Math.abs(draft.amount) : null;
      confirmDelete = false;
    }
  });

  const isNew = $derived(!tx);
  const valid = $derived(!!draft.date && abs != null && abs > 0 && !!draft.accountId);

  function submit() {
    if (!valid || abs == null) return;
    const t: Tx = { ...draft, amount: direction === 'out' ? -abs : abs, label: draft.label.trim(), note: draft.note.trim() };
    updateTx(originalDate || t.date, t);
    open = false;
    toast(isNew ? 'Buchung erfasst.' : 'Buchung gespeichert.');
  }

  function remove() {
    deleteTx(new Set([draft.id]));
    open = false;
    toast('Buchung gelöscht.');
  }
</script>

<Modal bind:open title={isNew ? 'Buchung erfassen' : 'Buchung bearbeiten'}>
  <form class="stack" id="tx-form" onsubmit={(e) => { e.preventDefault(); submit(); }}>
    <div class="segmented" role="group" aria-label="Richtung">
      <button type="button" aria-pressed={direction === 'out'} onclick={() => (direction = 'out')}>Ausgabe</button>
      <button type="button" aria-pressed={direction === 'in'} onclick={() => (direction = 'in')}>Einnahme</button>
    </div>
    <div class="form-grid">
      <AmountInput id="tx-amt" label="Betrag" bind:value={abs} required />
      <label class="field"><span>Datum</span><input type="date" bind:value={draft.date} required /></label>
      <AccountSelect id="tx-acc" bind:value={draft.accountId as string | null} />
      <CategorySelect id="tx-cat" bind:value={draft.categoryId} />
    </div>
    <label class="field"><span>Label</span><input bind:value={draft.label} autocomplete="off" placeholder="z. B. Supermarkt" /></label>
    <label class="field"><span>Notiz (optional)</span><textarea rows="2" bind:value={draft.note}></textarea></label>
    {#if !isNew}
      {#if !confirmDelete}
        <button type="button" class="btn danger" onclick={() => (confirmDelete = true)}>Buchung löschen</button>
      {:else}
        <div class="notice warn">Gelöschte importierte Buchungen werden bei einem erneuten Import nicht wieder angelegt.</div>
        <button type="button" class="btn danger" onclick={remove}>Wirklich löschen</button>
      {/if}
    {/if}
  </form>
  {#snippet footer()}
    <button class="btn" onclick={() => (open = false)}>Abbrechen</button>
    <button class="btn primary" type="submit" form="tx-form" disabled={!valid}>Speichern</button>
  {/snippet}
</Modal>
