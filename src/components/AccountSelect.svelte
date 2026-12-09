<script lang="ts">
  import { db } from '../lib/session.svelte';
  let { value = $bindable(), label = 'Konto', id, allowEmpty = false, emptyLabel = '– kein Konto –' }:
    { value: string | null; label?: string; id: string; allowEmpty?: boolean; emptyLabel?: string } = $props();
</script>

<label class="field" for={id}><span>{label}</span>
  <select {id} value={value ?? ''} onchange={(e) => (value = (e.currentTarget as HTMLSelectElement).value || null)}>
    {#if allowEmpty}<option value="">{emptyLabel}</option>{/if}
    {#each db.accounts.filter((a) => !a.archived) as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
  </select>
</label>
