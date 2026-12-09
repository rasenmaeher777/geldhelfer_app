<script lang="ts">
  import { db } from '../lib/session.svelte';
  import { CATEGORY_TYPES } from '../lib/types';
  let { value = $bindable(), label = 'Kategorie', id, allowEmpty = true, onchange, compact = false }:
    { value: string | null; label?: string; id: string; allowEmpty?: boolean; onchange?: (v: string | null) => void; compact?: boolean } = $props();
</script>

{#snippet select()}
  <select {id} value={value ?? ''} aria-label={compact ? label : undefined}
    onchange={(e) => { const v = (e.currentTarget as HTMLSelectElement).value || null; value = v; onchange?.(v); }}>
    {#if allowEmpty}<option value="">– Unkategorisiert –</option>{/if}
    {#each CATEGORY_TYPES as t (t.value)}
      <optgroup label={t.label}>
        {#each db.categories.filter((c) => c.type === t.value) as c (c.id)}
          <option value={c.id}>{c.name}</option>
        {/each}
      </optgroup>
    {/each}
  </select>
{/snippet}

{#if compact}
  {@render select()}
{:else}
  <label class="field" for={id}><span>{label}</span>{@render select()}</label>
{/if}
