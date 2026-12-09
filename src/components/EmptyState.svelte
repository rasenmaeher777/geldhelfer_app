<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  let { icon = 'info', title, text = '', children }: { icon?: string; title: string; text?: string; children?: Snippet } = $props();
</script>

<div class="empty">
  <div class="ic"><Icon name={icon} size={28} /></div>
  <h3>{title}</h3>
  {#if text}<p class="muted">{text}</p>{/if}
  {#if children}<div class="row center">{@render children()}</div>{/if}
</div>

<style>
  .empty { text-align: center; padding: var(--s-10) var(--s-4); display: flex; flex-direction: column; align-items: center; gap: var(--s-2); }
  .ic { width: 56px; height: 56px; border-radius: 50%; background: var(--surface-2); color: var(--text-2); display: grid; place-items: center; margin-bottom: var(--s-2); }
  p { max-width: 42ch; }
  .center { justify-content: center; }
</style>
