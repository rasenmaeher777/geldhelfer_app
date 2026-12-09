<script lang="ts">
  import type { Snippet } from 'svelte';
  import InfoTip from './InfoTip.svelte';
  let { title, subtitle = '', actions, info, eyebrow = '' }:
    { title: string; subtitle?: string; actions?: Snippet; info?: string; eyebrow?: string } = $props();
</script>

<header class="page-header">
  <div class="grow">
    {#if eyebrow}<div class="eyebrow">{eyebrow}</div>{/if}
    <h1>{title}{#if info}<InfoTip id={info} />{/if}</h1>
    {#if subtitle}<p class="muted sub">{subtitle}</p>{/if}
  </div>
  {#if actions}<div class="actions">{@render actions()}</div>{/if}
</header>

<style>
  .page-header { display: flex; gap: var(--s-4); align-items: flex-end; justify-content: space-between; flex-wrap: wrap; margin-bottom: var(--s-5); }
  .eyebrow { font-size: 0.78rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--accent-strong); margin-bottom: 2px; }
  h1 { display: flex; align-items: center; flex-wrap: wrap; }
  .sub { margin: var(--s-1) 0 0; }
  .actions { display: flex; gap: var(--s-2); align-items: center; flex-wrap: wrap; }
</style>
