<script lang="ts">
  import type { Snippet } from 'svelte';
  let { title, subtitle = '', actions }: { title: string; subtitle?: string; actions?: Snippet } = $props();
</script>

<header class="page-header">
  <div class="grow">
    <h1>{title}</h1>
    {#if subtitle}<p class="muted sub">{subtitle}</p>{/if}
  </div>
  {#if actions}<div class="actions">{@render actions()}</div>{/if}
</header>

<style>
  .page-header { display: flex; gap: var(--s-4); align-items: flex-end; justify-content: space-between; flex-wrap: wrap; margin-bottom: var(--s-6); }
  .sub { margin: var(--s-1) 0 0; }
  .actions { display: flex; gap: var(--s-2); align-items: center; flex-wrap: wrap; }
</style>
