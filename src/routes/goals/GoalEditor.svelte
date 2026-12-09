<script lang="ts">
  import Modal from '../../components/Modal.svelte';
  import AmountInput from '../../components/AmountInput.svelte';
  import AccountSelect from '../../components/AccountSelect.svelte';
  import { db, save } from '../../lib/session.svelte';
  import { newId } from '../../lib/id';
  import type { Goal } from '../../lib/types';

  let { open = $bindable(false), goal = null }: { open: boolean; goal: Goal | null } = $props();
  let draft: Goal = $state(blank());
  let target: number | null = $state(null);
  let current: number | null = $state(null);
  let linked = $state(false);
  let confirmDelete = $state(false);

  function blank(): Goal {
    return { id: newId(), name: '', targetCents: 0, targetDate: null, currentCents: 0, accountId: null, kind: 'custom' };
  }

  $effect(() => {
    if (open) {
      draft = goal ? { ...goal } : blank();
      target = draft.targetCents || null;
      current = draft.currentCents || null;
      linked = !!draft.accountId;
      confirmDelete = false;
    }
  });

  const isEmergency = $derived(draft.kind === 'emergency');
  const valid = $derived(!!draft.name.trim() && (isEmergency || (target != null && target > 0)));

  function submit() {
    if (!valid) return;
    const g: Goal = { ...draft, name: draft.name.trim(), targetCents: target ?? 0, currentCents: current ?? 0, accountId: linked ? draft.accountId : null, targetDate: draft.targetDate || null };
    const i = db.goals.findIndex((x) => x.id === g.id);
    if (i >= 0) db.goals[i] = g; else db.goals.push(g);
    save('goals');
    open = false;
  }

  function remove() {
    db.goals = db.goals.filter((g) => g.id !== draft.id);
    save('goals');
    open = false;
  }
</script>

<Modal bind:open title={goal ? 'Sparziel bearbeiten' : 'Sparziel anlegen'}>
  <form class="stack" id="goal-form" onsubmit={(e) => { e.preventDefault(); submit(); }}>
    <label class="field"><span>Name</span><input bind:value={draft.name} required autocomplete="off" placeholder="z. B. Urlaub, neues Auto" /></label>
    {#if isEmergency}
      <div class="notice">Der Notgroschen wird automatisch befüllt: Ziel = {db.settings.emergencyFactor} × Lebenshaltung, Stand = Summe der als „Notgroschen“ markierten Konten.</div>
    {:else}
      <div class="form-grid">
        <AmountInput id="g-target" label="Zielbetrag" bind:value={target} required />
        <label class="field"><span>Zieldatum (optional)</span><input type="date" bind:value={draft.targetDate} /></label>
      </div>
      <div class="segmented" role="group" aria-label="Aktueller Betrag">
        <button type="button" aria-pressed={!linked} onclick={() => (linked = false)}>Betrag manuell</button>
        <button type="button" aria-pressed={linked} onclick={() => { linked = true; draft.accountId ??= db.accounts[0]?.id ?? null; }}>Aus Konto</button>
      </div>
      {#if linked}
        <AccountSelect id="g-acc" bind:value={draft.accountId} label="Konto (Saldo = aktueller Betrag)" />
      {:else}
        <AmountInput id="g-cur" label="Bereits angespart" bind:value={current} />
      {/if}
    {/if}
    {#if goal && !isEmergency}
      {#if !confirmDelete}<button type="button" class="btn danger" onclick={() => (confirmDelete = true)}>Sparziel löschen</button>
      {:else}<button type="button" class="btn danger" onclick={remove}>Wirklich löschen</button>{/if}
    {/if}
  </form>
  {#snippet footer()}
    <button class="btn" onclick={() => (open = false)}>Abbrechen</button>
    <button class="btn primary" type="submit" form="goal-form" disabled={!valid}>Speichern</button>
  {/snippet}
</Modal>
