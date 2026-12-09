<script lang="ts">
  import Modal from '../../components/Modal.svelte';
  import AmountInput from '../../components/AmountInput.svelte';
  import CategorySelect from '../../components/CategorySelect.svelte';
  import { db, save } from '../../lib/session.svelte';
  import { newId } from '../../lib/id';
  import type { Rule } from '../../lib/types';
  import { toast } from '../../lib/toast.svelte';

  let { open = $bindable(false), rule = null, preset = null, onsaved }:
    { open: boolean; rule?: Rule | null; preset?: Partial<Rule> | null; onsaved?: (r: Rule) => void } = $props();

  let draft: Rule = $state(blank());
  let confirmDelete = $state(false);

  function blank(): Rule {
    return { id: newId(), keyword: '', field: 'any', amountOp: null, amountCents: null, categoryId: db.categories[0]?.id ?? '', label: '' };
  }

  $effect(() => {
    if (open) { draft = rule ? { ...rule } : { ...blank(), ...(preset ?? {}) }; confirmDelete = false; }
  });

  const isNew = $derived(!db.rules.some((r) => r.id === draft.id));
  const valid = $derived(!!draft.keyword.trim() && !!draft.categoryId && (!draft.amountOp || draft.amountCents != null));

  function submit() {
    if (!valid) return;
    const wasNew = isNew;
    const r: Rule = { ...draft, keyword: draft.keyword.trim(), label: draft.label.trim(), amountCents: draft.amountOp ? draft.amountCents : null };
    const i = db.rules.findIndex((x) => x.id === r.id);
    if (i >= 0) db.rules[i] = r; else db.rules.unshift(r);
    save('rules');
    open = false;
    toast(wasNew ? 'Regel erstellt.' : 'Regel gespeichert.');
    onsaved?.(r);
  }

  function remove() {
    db.rules = db.rules.filter((r) => r.id !== draft.id);
    save('rules');
    open = false;
  }
</script>

<Modal bind:open title={isNew ? 'Regel erstellen' : 'Regel bearbeiten'}>
  <form class="stack" id="rule-form" onsubmit={(e) => { e.preventDefault(); submit(); }}>
    <label class="field"><span>Suchwort</span>
      <input bind:value={draft.keyword} required autocomplete="off" placeholder="z. B. REWE" />
    </label>
    <small class="muted">Groß-/Kleinschreibung egal; das Wort muss als ganzes Wort vorkommen. Gespeichert wird nur dieses Suchwort, nie der Originaltext der Buchung.</small>
    <label class="field"><span>Suchen in</span>
      <select bind:value={draft.field}>
        <option value="any">Gegenpartei oder Verwendungszweck</option>
        <option value="counterparty">nur Gegenpartei</option>
        <option value="purpose">nur Verwendungszweck</option>
      </select>
    </label>
    <div class="form-grid">
      <label class="field"><span>Betragsbedingung (optional)</span>
        <select value={draft.amountOp ?? ''} onchange={(e) => (draft.amountOp = ((e.currentTarget as HTMLSelectElement).value || null) as Rule['amountOp'])}>
          <option value="">keine</option>
          <option value="gt">Betrag größer als</option>
          <option value="lt">Betrag kleiner als</option>
        </select>
      </label>
      {#if draft.amountOp}
        <AmountInput id="rule-amt" label="Grenze (Ausgaben negativ)" bind:value={draft.amountCents} allowNegative />
      {/if}
    </div>
    <CategorySelect id="rule-cat" bind:value={draft.categoryId as string | null} allowEmpty={false} />
    <label class="field"><span>Label (optional)</span><input bind:value={draft.label} autocomplete="off" placeholder="z. B. Supermarkt" /></label>
    {#if !isNew}
      {#if !confirmDelete}
        <button type="button" class="btn danger" onclick={() => (confirmDelete = true)}>Regel löschen</button>
      {:else}
        <button type="button" class="btn danger" onclick={remove}>Wirklich löschen</button>
      {/if}
    {/if}
  </form>
  {#snippet footer()}
    <button class="btn" onclick={() => (open = false)}>Abbrechen</button>
    <button class="btn primary" type="submit" form="rule-form" disabled={!valid}>Speichern</button>
  {/snippet}
</Modal>
