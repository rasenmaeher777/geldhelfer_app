<script lang="ts">
  import PageHeader from '../../components/PageHeader.svelte';
  import Icon from '../../components/Icon.svelte';
  import CategoryDot from '../../components/CategoryDot.svelte';
  import EmptyState from '../../components/EmptyState.svelte';
  import BackLink from './BackLink.svelte';
  import RuleEditor from './RuleEditor.svelte';
  import { db, save } from '../../lib/session.svelte';
  import { formatCents } from '../../lib/money';
  import type { Rule } from '../../lib/types';

  let open = $state(false);
  let editing: Rule | null = $state(null);
  let dragIndex: number | null = $state(null);
  let overIndex: number | null = $state(null);

  function move(i: number, delta: number) {
    const j = i + delta;
    if (j < 0 || j >= db.rules.length) return;
    const arr = [...db.rules];
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
    db.rules = arr;
    save('rules');
  }

  function drop(to: number) {
    if (dragIndex == null || dragIndex === to) { dragIndex = overIndex = null; return; }
    const arr = [...db.rules];
    const [item] = arr.splice(dragIndex, 1);
    arr.splice(to, 0, item!);
    db.rules = arr;
    dragIndex = overIndex = null;
    save('rules');
  }

  const fieldLabel = { any: 'Gegenpartei/Zweck', counterparty: 'Gegenpartei', purpose: 'Zweck' } as const;
</script>

<BackLink />
<PageHeader title="Regeln" subtitle="Wenn Gegenpartei oder Verwendungszweck ein Suchwort enthält → Kategorie und Label. Die erste passende Regel gewinnt.">
  {#snippet actions()}<button class="btn primary" onclick={() => { editing = null; open = true; }}><Icon name="plus" size={18} /> Regel</button>{/snippet}
</PageHeader>

<div class="notice" style="margin-bottom: var(--s-4)">
  Regeln wirken beim <strong>CSV-Import</strong>. Ein nachträgliches „Alle Buchungen neu kategorisieren“ ist nicht möglich, weil Gegenpartei und Verwendungszweck aus Datenschutzgründen nie gespeichert werden.
  Importiere die CSV erneut, um Regeln anzuwenden – bereits vorhandene Buchungen werden dabei als Duplikate erkannt; deren Kategorie änderst du in der Buchungsliste (Mehrfachauswahl).
</div>

{#if !db.rules.length}
  <div class="card"><EmptyState icon="filter" title="Keine Regeln" text="Lege Regeln an, damit Buchungen beim Import automatisch kategorisiert werden." /></div>
{:else}
  <div class="card">
    <ol class="list rules">
      {#each db.rules as r, i (r.id)}
        <li
          draggable="true"
          class:dragging={dragIndex === i}
          class:over={overIndex === i && dragIndex !== i}
          ondragstart={(e) => { dragIndex = i; e.dataTransfer?.setData('text/plain', String(i)); }}
          ondragover={(e) => { e.preventDefault(); overIndex = i; }}
          ondragend={() => (dragIndex = overIndex = null)}
          ondrop={(e) => { e.preventDefault(); drop(i); }}
        >
          <span class="grip" aria-hidden="true"><Icon name="grip" size={18} /></span>
          <span class="pos num">{i + 1}.</span>
          <button class="item grow" onclick={() => { editing = r; open = true; }}>
            <strong>{r.keyword}</strong>
            <small class="muted"> in {fieldLabel[r.field]}{#if r.amountOp && r.amountCents != null}, Betrag {r.amountOp === 'gt' ? '>' : '<'} {formatCents(r.amountCents)}{/if}</small>
            <span class="row tags"><CategoryDot id={r.categoryId} wrap />{#if r.label}<span class="chip wrap">{r.label}</span>{/if}</span>
          </button>
          <span class="arrows">
            <button class="btn ghost icon" aria-label="Regel {r.keyword} nach oben" disabled={i === 0} onclick={() => move(i, -1)}><Icon name="chevron-up" size={18} /></button>
            <button class="btn ghost icon" aria-label="Regel {r.keyword} nach unten" disabled={i === db.rules.length - 1} onclick={() => move(i, 1)}><Icon name="chevron-down" size={18} /></button>
          </span>
        </li>
      {/each}
    </ol>
  </div>
{/if}

<RuleEditor bind:open rule={editing} />

<style>
  .rules li { display: flex; align-items: center; gap: var(--s-2); padding: var(--s-2) 0; }
  .rules li.dragging { opacity: 0.4; }
  .rules li.over { box-shadow: inset 0 2px 0 var(--accent); }
  .grip { color: var(--text-3); cursor: grab; }
  @media (max-width: 767px) { .grip { display: none; } }
  .pos { color: var(--text-3); width: 2em; text-align: right; font-size: 0.85rem; }
  .item { all: unset; box-sizing: border-box; cursor: pointer; min-height: 44px; display: flex; flex-direction: column; justify-content: center; flex: 1 1 auto; min-width: 0; overflow-wrap: break-word; hyphens: auto; }
  .item:focus-visible { outline: 2px solid var(--accent); border-radius: 8px; }
  .tags { gap: 6px; margin-top: 2px; }
  .arrows { display: flex; flex: none; }
  /* Handy: Pfeile untereinander, damit Suchwort und Kategorie Platz haben */
  @media (max-width: 480px) { .arrows { flex-direction: column; } .pos { width: auto; } }
</style>
