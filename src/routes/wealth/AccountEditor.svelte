<script lang="ts">
  import Modal from '../../components/Modal.svelte';
  import AmountInput from '../../components/AmountInput.svelte';
  import Amount from '../../components/Amount.svelte';
  import Icon from '../../components/Icon.svelte';
  import { allTx, db, save } from '../../lib/session.svelte';
  import { ACCOUNT_TYPES, type Account, type AccountType } from '../../lib/types';
  import { formatDate, todayIso } from '../../lib/dates';
  import { newId } from '../../lib/id';
  import { parseDecimal, formatNumber } from '../../lib/money';
  import { toast } from '../../lib/toast.svelte';

  let { open = $bindable(false), account = null }: { open: boolean; account: Account | null } = $props();

  let draft: Account = $state(blank());
  let rateText = $state('');
  let balDate = $state(todayIso());
  let balCents: number | null = $state(null);
  let confirmDelete = $state(false);

  function blank(): Account {
    return { id: newId(), name: '', type: 'giro', emergency: false, liquid: true, interestRate: null, archived: false };
  }

  $effect(() => {
    if (open) {
      draft = account ? { ...account } : blank();
      rateText = draft.interestRate != null ? formatNumber(draft.interestRate * 100, 3) : '';
      balDate = todayIso(); balCents = null; confirmDelete = false;
    }
  });

  const isNew = $derived(!db.accounts.some((a) => a.id === draft.id));
  const entries = $derived(db.balances.entries.filter((e) => e.accountId === draft.id).sort((a, b) => (a.date < b.date ? 1 : -1)));
  const txCount = $derived(open ? allTx().filter((t) => t.accountId === draft.id).length : 0);

  function onType(t: AccountType) {
    draft.type = t;
    draft.liquid = ['giro', 'tagesgeld', 'bargeld'].includes(t);
    if (t !== 'tagesgeld') draft.emergency = draft.emergency && draft.liquid;
    if (t === 'tagesgeld' && isNew) draft.emergency = true;
  }

  function submit() {
    if (!draft.name.trim()) return;
    const wasNew = isNew;
    const rate = rateText.trim() ? parseDecimal(rateText) : null;
    draft.interestRate = rate == null ? null : rate / 100;
    const i = db.accounts.findIndex((a) => a.id === draft.id);
    if (i >= 0) db.accounts[i] = { ...draft }; else db.accounts.push({ ...draft });
    save('accounts');
    if (balCents != null) addBalance();
    open = false;
    toast(wasNew ? 'Konto angelegt.' : 'Konto gespeichert.');
  }

  function addBalance() {
    if (balCents == null) return;
    if (!db.accounts.some((a) => a.id === draft.id)) { db.accounts.push({ ...draft, name: draft.name || 'Konto' }); save('accounts'); }
    db.balances.entries.push({ id: newId(), accountId: draft.id, date: balDate, cents: balCents, source: 'manual' });
    save('balances');
    balCents = null;
  }

  function removeEntry(id: string) {
    db.balances.entries = db.balances.entries.filter((e) => e.id !== id);
    save('balances');
  }

  function remove() {
    if (txCount > 0) {
      const i = db.accounts.findIndex((a) => a.id === draft.id);
      if (i >= 0) db.accounts[i]!.archived = true;
      toast('Konto archiviert (es hat noch Buchungen).');
    } else {
      db.accounts = db.accounts.filter((a) => a.id !== draft.id);
      db.balances.entries = db.balances.entries.filter((e) => e.accountId !== draft.id);
      save('balances');
      toast('Konto gelöscht.');
    }
    save('accounts');
    open = false;
  }
</script>

<Modal bind:open title={isNew ? 'Konto anlegen' : 'Konto bearbeiten'}>
  <form class="stack" id="acc-form" onsubmit={(e) => { e.preventDefault(); submit(); }}>
    <label class="field"><span>Name</span><input bind:value={draft.name} required placeholder="z. B. Girokonto, Tagesgeld" autocomplete="off" /></label>
    <p class="disclaimer">Bitte keine IBAN oder Kontonummer eintragen – ein frei gewählter Name genügt.</p>
    <label class="field"><span>Kontotyp</span>
      <select value={draft.type} onchange={(e) => onType((e.currentTarget as HTMLSelectElement).value as AccountType)}>
        {#each ACCOUNT_TYPES as t (t.value)}<option value={t.value}>{t.label}</option>{/each}
      </select>
    </label>
    <label class="check"><input type="checkbox" bind:checked={draft.liquid} /> <span>Liquide (kurzfristig verfügbar)</span></label>
    <label class="check"><input type="checkbox" bind:checked={draft.emergency} /> <span>Zählt zum Notgroschen</span></label>
    <label class="field"><span>Zinssatz p. a. in % (optional)</span><input bind:value={rateText} inputmode="decimal" placeholder="z. B. 2,25" /></label>

    <hr />
    <h3>Kontostand</h3>
    <div class="form-grid">
      <label class="field"><span>Datum</span><input type="date" bind:value={balDate} /></label>
      <AmountInput id="bal" label="Saldo" bind:value={balCents} allowNegative />
    </div>
    {#if !isNew}<button type="button" class="btn small" disabled={balCents == null} onclick={addBalance}><Icon name="plus" size={16} /> Saldo eintragen</button>{/if}
    {#if entries.length}
      <ul class="list">
        {#each entries.slice(0, 12) as e (e.id)}
          <li class="row between entry">
            <span class="num">{formatDate(e.date)} {#if e.source === 'csv'}<span class="chip">CSV</span>{/if}</span>
            <span class="row"><Amount cents={e.cents} /><button type="button" class="btn ghost icon" aria-label="Saldo-Eintrag löschen" onclick={() => removeEntry(e.id)}><Icon name="trash" size={16} /></button></span>
          </li>
        {/each}
      </ul>
    {/if}
    {#if !isNew}
      <hr />
      {#if !confirmDelete}
        <button type="button" class="btn danger" onclick={() => (confirmDelete = true)}>Konto löschen</button>
      {:else}
        <div class="notice warn">{txCount > 0 ? `Das Konto hat ${txCount} Buchungen und wird daher archiviert statt gelöscht.` : 'Konto und Saldo-Verlauf wirklich löschen?'}</div>
        <button type="button" class="btn danger" onclick={remove}>{txCount > 0 ? 'Archivieren' : 'Endgültig löschen'}</button>
      {/if}
    {/if}
  </form>
  {#snippet footer()}
    <button class="btn" onclick={() => (open = false)}>Abbrechen</button>
    <button class="btn primary" type="submit" form="acc-form" disabled={!draft.name.trim()}>Speichern</button>
  {/snippet}
</Modal>

<style>
  .entry { padding: 4px 0; }
</style>
