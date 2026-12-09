<script lang="ts">
  import PageHeader from '../components/PageHeader.svelte';
  import InfoTip from '../components/InfoTip.svelte';
  import MonthPicker from '../components/MonthPicker.svelte';
  import Icon from '../components/Icon.svelte';
  import Amount from '../components/Amount.svelte';
  import EmptyState from '../components/EmptyState.svelte';
  import CategorySelect from '../components/CategorySelect.svelte';
  import TxEditor from './transactions/TxEditor.svelte';
  import { db, deleteTx, upsertTx } from '../lib/session.svelte';
  import { categoryById, accountName } from '../lib/lookup';
  import { currentMonth, formatDate, type MonthKey } from '../lib/dates';
  import { href, route } from '../lib/router.svelte';
  import type { Tx } from '../lib/types';
  import { toast } from '../lib/toast.svelte';

  const latestMonth = Object.keys(db.months).sort().at(-1);
  let month: MonthKey = $state(route.query.get('m') ?? (db.months[currentMonth()]?.length ? currentMonth() : latestMonth ?? currentMonth()));
  let query = $state('');
  let account = $state('');
  let category = $state(route.query.get('c') ?? '');
  let direction = $state<'' | 'in' | 'out'>('');
  let selected = $state(new Set<string>());
  let editorOpen = $state(false);
  let editing: Tx | null = $state(null);
  let bulkCategory: string | null = $state(null);
  let confirmBulkDelete = $state(false);

  const norm = (s: string) => s.toLowerCase();

  const list = $derived.by(() => {
    const q = norm(query.trim());
    return (db.months[month] ?? []).filter((t) => {
      if (account && t.accountId !== account) return false;
      if (category === '__none') { if (t.categoryId && categoryById(db, t.categoryId)) return false; }
      else if (category && t.categoryId !== category) return false;
      if (direction === 'in' && t.amount <= 0) return false;
      if (direction === 'out' && t.amount >= 0) return false;
      if (q) {
        const hay = norm(`${t.label} ${t.note} ${categoryById(db, t.categoryId)?.name ?? 'unkategorisiert'}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  const sumIn = $derived(list.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0));
  const sumOut = $derived(list.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0));
  const allSelected = $derived(list.length > 0 && list.every((t) => selected.has(t.id)));

  $effect(() => { void month; selected = new Set(); });

  function toggle(id: string) {
    const s = new Set(selected);
    if (s.has(id)) s.delete(id); else s.add(id);
    selected = s;
  }
  function toggleAll() { selected = allSelected ? new Set() : new Set(list.map((t) => t.id)); }

  function applyBulk() {
    const changed = list.filter((t) => selected.has(t.id)).map((t) => ({ ...$state.snapshot(t), categoryId: bulkCategory }));
    upsertTx(changed);
    toast(`${changed.length} Buchungen umkategorisiert.`);
    selected = new Set();
  }

  function bulkDelete() {
    deleteTx(selected);
    toast(`${selected.size} Buchungen gelöscht.`);
    selected = new Set();
    confirmBulkDelete = false;
  }

  function edit(t: Tx | null) { editing = t; editorOpen = true; }
</script>

<PageHeader title="Buchungen" eyebrow="Was ist passiert?" info="kategorie" subtitle="Alle Ein- und Ausgaben eines Monats – suchen, filtern und Kategorien korrigieren.">
  {#snippet actions()}
    <MonthPicker bind:month />
    <button class="btn primary" onclick={() => edit(null)}><Icon name="plus" size={18} /> Buchung</button>
  {/snippet}
</PageHeader>

<section class="filters">
  <label class="search"><span class="sr-only">Suche</span>
    <Icon name="search" size={18} />
    <input type="search" placeholder="Suche in Label, Notiz, Kategorie" bind:value={query} />
  </label>
  <select bind:value={account} aria-label="Konto filtern">
    <option value="">Alle Konten</option>
    {#each db.accounts as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
  </select>
  <select bind:value={category} aria-label="Kategorie filtern">
    <option value="">Alle Kategorien</option>
    <option value="__none">Unkategorisiert</option>
    {#each db.categories as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
  </select>
  <select bind:value={direction} aria-label="Richtung filtern">
    <option value="">Ein- und Ausgänge</option><option value="in">Nur Eingänge</option><option value="out">Nur Ausgänge</option>
  </select>
</section>

{#if selected.size}
  <section class="card bulk row">
    <strong>{selected.size} ausgewählt</strong>
    <div class="grow bulk-cat"><CategorySelect id="bulk-cat" compact label="Neue Kategorie" bind:value={bulkCategory} /></div>
    <button class="btn primary small" onclick={applyBulk}>Umkategorisieren</button>
    {#if !confirmBulkDelete}<button class="btn danger small" onclick={() => (confirmBulkDelete = true)}>Löschen</button>
    {:else}<button class="btn danger small" onclick={bulkDelete}>Wirklich {selected.size} löschen</button>{/if}
    <button class="btn ghost small" onclick={() => { selected = new Set(); confirmBulkDelete = false; }}>Abbrechen</button>
  </section>
{/if}

{#if !Object.keys(db.months).length}
  <div class="card"><EmptyState icon="upload" title="Noch keine Buchungen" text="Importiere deine erste CSV-Datei oder erfasse eine Buchung manuell.">
    <a class="btn primary" href={href('/import')}>CSV importieren</a>
    <button class="btn" onclick={() => edit(null)}>Manuell erfassen</button>
  </EmptyState></div>
{:else if !list.length}
  <div class="card"><EmptyState icon="search" title="Keine Buchungen" text="In diesem Monat gibt es keine Buchungen, die zu den Filtern passen." /></div>
{:else}
  <div class="card">
    <div class="row between head">
      <label class="check"><input type="checkbox" checked={allSelected} onchange={toggleAll} /> <span class="muted">{list.length} Buchungen</span></label>
      <span class="muted sums">Ein <Amount cents={sumIn} /> · Aus <Amount cents={sumOut} /></span>
    </div>
    <ul class="list">
      {#each list as t (t.id)}
        {@const c = categoryById(db, t.categoryId)}
        {@const meta = `${formatDate(t.date)} · ${c?.name ?? 'Unkategorisiert'}${db.accounts.length > 1 ? ` · ${accountName(db, t.accountId)}` : ''}${t.note ? ` · ${t.note}` : ''}`}
        <li class="tx" class:sel={selected.has(t.id)}>
          <label class="pick"><input type="checkbox" checked={selected.has(t.id)} onchange={() => toggle(t.id)} aria-label="Buchung auswählen" /></label>
          <button class="item" onclick={() => edit(t)}>
            <span class="dot" style:background={c?.color ?? 'var(--text-3)'}></span>
            <span class="grow main">
              <span class="title" title={t.label || c?.name || 'Ohne Bezeichnung'}>{t.label || c?.name || 'Ohne Bezeichnung'}</span>
              <small class="muted" title={meta}>{meta}</small>
            </span>
            <Amount cents={t.amount} />
          </button>
        </li>
      {/each}
    </ul>
  </div>
{/if}

<TxEditor bind:open={editorOpen} tx={editing} defaultDate={month === currentMonth() ? undefined : `${month}-01`} />

<style>
  .filters { display: grid; grid-template-columns: 1fr; gap: var(--s-2); margin-bottom: var(--s-4); }
  @media (min-width: 768px) { .filters { grid-template-columns: 2fr 1fr 1fr 1fr; } }
  .search { position: relative; display: block; }
  .search :global(svg) { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--text-3); }
  .search input { padding-left: 38px; }
  .bulk { margin-bottom: var(--s-4); position: sticky; top: calc(56px + var(--top-cap)); z-index: 5; padding: var(--s-3) var(--s-4); }
  @media (min-width: 768px) { .bulk { top: var(--s-4); } }
  .bulk-cat { min-width: 180px; }
  .head { padding-bottom: var(--s-2); border-bottom: 1px solid var(--border); }
  .sums { font-size: 0.85rem; }
  .tx { display: flex; align-items: center; gap: var(--s-3); }
  .tx.sel { background: var(--accent-soft); margin: 0 calc(-1 * var(--s-2)); padding: 0 var(--s-2); border-radius: 8px; }
  .item { all: unset; box-sizing: border-box; flex: 1; display: flex; align-items: center; gap: var(--s-3); min-height: 56px; cursor: pointer; min-width: 0; }
  .item:focus-visible { outline: 2px solid var(--accent); border-radius: 8px; }
  .main { display: flex; flex-direction: column; min-width: 0; }
  .title { font-weight: 550; overflow-wrap: break-word; hyphens: auto; }
  .main small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  /* Schmale Handys: Metazeile darf zweizeilig werden */
  @media (max-width: 420px) { .main small { white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow-wrap: anywhere; } }
  .pick { display: grid; place-items: center; width: 32px; min-height: 44px; flex: none; cursor: pointer; }
</style>
