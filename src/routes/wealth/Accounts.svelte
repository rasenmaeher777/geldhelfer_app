<script lang="ts">
  import Amount from '../../components/Amount.svelte';
  import EmptyState from '../../components/EmptyState.svelte';
  import Icon from '../../components/Icon.svelte';
  import AccountEditor from './AccountEditor.svelte';
  import { allTx, db } from '../../lib/session.svelte';
  import { accountBalance, isLiabilityAccount } from '../../lib/calc/common';
  import { accountTypeLabel } from '../../lib/lookup';
  import { formatPercent } from '../../lib/money';
  import type { Account } from '../../lib/types';

  let open = $state(false);
  let editing: Account | null = $state(null);
  let showArchived = $state(false);

  const txs = $derived(allTx());
  const rows = $derived(db.accounts.filter((a) => showArchived || !a.archived).map((a) => ({ a, bal: accountBalance(a.id, db.balances.entries, txs) })));
  const total = $derived(rows.filter((r) => !r.a.archived).reduce((s, r) => s + r.bal, 0));

  function edit(a: Account | null) { editing = a; open = true; }
</script>

<div class="stack">
  <div class="row between">
    <p class="muted m0">Summe aller Konten: <strong><Amount cents={total} /></strong></p>
    <button class="btn primary" onclick={() => edit(null)}><Icon name="plus" size={18} /> Konto</button>
  </div>

  {#if !db.accounts.length}
    <div class="card"><EmptyState icon="bank" title="Noch keine Konten" text="Lege dein Girokonto, Tagesgeld und weitere Konten an. Kontostände kannst du manuell eintragen oder aus der CSV übernehmen.">
      <button class="btn primary" onclick={() => edit(null)}>Erstes Konto anlegen</button>
    </EmptyState></div>
  {:else}
    <div class="card">
      <ul class="list">
        {#each rows as { a, bal } (a.id)}
          <li>
            <button class="item" onclick={() => edit(a)}>
              <span class="grow">
                <strong>{a.name}</strong>{#if a.archived} <span class="chip">archiviert</span>{/if}
                <small class="muted meta">
                  {accountTypeLabel(a.type)}
                  {#if a.liquid} · liquide{/if}
                  {#if a.emergency} · Notgroschen{/if}
                  {#if a.interestRate != null} · {formatPercent(a.interestRate, 2)} p. a.{/if}
                </small>
              </span>
              <span class="r"><Amount cents={bal} colored={false} class={bal < 0 || isLiabilityAccount(a) ? 'negative' : ''} /></span>
              <Icon name="chevron-right" />
            </button>
          </li>
        {/each}
      </ul>
    </div>
    {#if db.accounts.some((a) => a.archived)}
      <label class="check"><input type="checkbox" bind:checked={showArchived} /> <span>Archivierte Konten anzeigen</span></label>
    {/if}
  {/if}
</div>

<AccountEditor bind:open account={editing} />

<style>
  .m0 { margin: 0; }
  .item { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: var(--s-3); width: 100%; padding: var(--s-3) 0; cursor: pointer; min-height: 56px; }
  .item:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 8px; }
  .meta { display: block; }
</style>
