<script lang="ts">
  import PageHeader from '../../components/PageHeader.svelte';
  import Modal from '../../components/Modal.svelte';
  import Icon from '../../components/Icon.svelte';
  import BackLink from './BackLink.svelte';
  import { allTx, db, save } from '../../lib/session.svelte';
  import { CATEGORY_TYPES, type Category } from '../../lib/types';
  import { ICONS } from '../../components/icons';
  import { PALETTE } from '../../lib/store/defaults';
  import { newId } from '../../lib/id';

  let open = $state(false);
  let draft: Category = $state({ id: '', name: '', type: 'variable', color: PALETTE[0]!, icon: 'dots' });
  let confirmDelete = $state(false);
  const iconNames = ['home', 'bolt', 'phone', 'shield', 'repeat', 'bank', 'car', 'cart', 'drop', 'cup', 'train', 'bag', 'star', 'plane', 'heart', 'gift', 'cash', 'dots', 'piggy', 'swap', 'income', 'book', 'coin'].filter((n) => ICONS[n]);

  const isNew = $derived(!db.categories.some((c) => c.id === draft.id));
  const usage = $derived(open ? allTx().filter((t) => t.categoryId === draft.id).length + db.rules.filter((r) => r.categoryId === draft.id).length + db.fixedCosts.filter((f) => f.categoryId === draft.id).length : 0);

  function edit(c: Category | null) {
    draft = c ? { ...c } : { id: newId(), name: '', type: 'variable', color: PALETTE[db.categories.length % PALETTE.length]!, icon: 'dots' };
    confirmDelete = false;
    open = true;
  }

  function submit() {
    if (!draft.name.trim()) return;
    const i = db.categories.findIndex((c) => c.id === draft.id);
    if (i >= 0) db.categories[i] = { ...draft }; else db.categories.push({ ...draft });
    save('categories');
    open = false;
  }

  function remove() {
    db.categories = db.categories.filter((c) => c.id !== draft.id);
    delete db.budgets.limits[draft.id];
    save('categories', 'budgets');
    open = false;
  }
</script>

<BackLink />
<PageHeader title="Kategorien" subtitle="Der Typ bestimmt, wie Buchungen in Lebenshaltung, Sparquote und Prognose einfließen.">
  {#snippet actions()}<button class="btn primary" onclick={() => edit(null)}><Icon name="plus" size={18} /> Kategorie</button>{/snippet}
</PageHeader>

<div class="grid cols-2">
  {#each CATEGORY_TYPES as t (t.value)}
    <section class="card">
      <h2>{t.label}</h2>
      {#if t.value === 'transfer'}<p class="muted small">Umbuchungen zwischen eigenen Konten zählen weder als Einnahme noch als Ausgabe.</p>{/if}
      {#if t.value === 'saving'}<p class="muted small">Sparen/Investieren mindert nicht die Lebenshaltung, wird aber im Geldfluss gezeigt.</p>{/if}
      <ul class="list">
        {#each db.categories.filter((c) => c.type === t.value) as c (c.id)}
          <li>
            <button class="item" onclick={() => edit(c)}>
              <span class="ic" style:color={c.color}><Icon name={c.icon} size={18} /></span>
              <span class="grow">{c.name}</span>
              <Icon name="chevron-right" size={18} />
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</div>

<Modal bind:open title={isNew ? 'Kategorie anlegen' : 'Kategorie bearbeiten'}>
  <form class="stack" id="cat-form" onsubmit={(e) => { e.preventDefault(); submit(); }}>
    <label class="field"><span>Name</span><input bind:value={draft.name} required autocomplete="off" /></label>
    <label class="field"><span>Typ</span>
      <select bind:value={draft.type}>{#each CATEGORY_TYPES as t (t.value)}<option value={t.value}>{t.label}</option>{/each}</select>
    </label>
    <fieldset class="stack-sm">
      <legend>Farbe</legend>
      <div class="swatches">
        {#each PALETTE as col (col)}
          <button type="button" class="sw" style:background={col} aria-label="Farbe {col}" aria-pressed={draft.color === col} onclick={() => (draft.color = col)}></button>
        {/each}
        <input type="color" bind:value={draft.color} aria-label="Eigene Farbe" />
      </div>
    </fieldset>
    <fieldset class="stack-sm">
      <legend>Symbol</legend>
      <div class="icons">
        {#each iconNames as n (n)}
          <button type="button" class="icn" aria-label="Symbol {n}" aria-pressed={draft.icon === n} onclick={() => (draft.icon = n)}><Icon name={n} size={18} /></button>
        {/each}
      </div>
    </fieldset>
    {#if !isNew}
      <hr />
      {#if !confirmDelete}
        <button type="button" class="btn danger" onclick={() => (confirmDelete = true)}>Kategorie löschen</button>
      {:else}
        <div class="notice warn">{usage > 0 ? `Die Kategorie wird ${usage}× verwendet. Betroffene Buchungen gelten danach als unkategorisiert, Regeln und Verträge verlieren die Zuordnung.` : 'Kategorie wirklich löschen?'}</div>
        <button type="button" class="btn danger" onclick={remove}>Endgültig löschen</button>
      {/if}
    {/if}
  </form>
  {#snippet footer()}
    <button class="btn" onclick={() => (open = false)}>Abbrechen</button>
    <button class="btn primary" type="submit" form="cat-form" disabled={!draft.name.trim()}>Speichern</button>
  {/snippet}
</Modal>

<style>
  .small { font-size: 0.85rem; }
  .item { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: var(--s-3); width: 100%; min-height: 44px; cursor: pointer; }
  .item:focus-visible { outline: 2px solid var(--accent); border-radius: 8px; }
  .ic { width: 32px; height: 32px; border-radius: 8px; background: var(--surface-2); display: grid; place-items: center; }
  fieldset { border: 0; padding: 0; margin: 0; }
  legend { font-size: 0.9rem; font-weight: 550; color: var(--text-2); margin-bottom: 4px; }
  .swatches, .icons { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .sw { width: 32px; height: 32px; border-radius: 50%; border: 2px solid var(--border); cursor: pointer; }
  .sw[aria-pressed='true'] { outline: 2px solid var(--text); outline-offset: 2px; }
  input[type='color'] { width: 40px; height: 34px; border: 1px solid var(--border); border-radius: 8px; background: none; padding: 2px; }
  .icn { width: 40px; height: 40px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); display: grid; place-items: center; cursor: pointer; color: var(--text-2); }
  .icn[aria-pressed='true'] { background: var(--accent-soft); border-color: var(--accent); color: var(--text); }
</style>
