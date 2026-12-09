<script lang="ts">
  import { onMount } from 'svelte';
  let needRefresh = $state(false);
  let update: ((reload?: boolean) => Promise<void>) | null = null;

  onMount(async () => {
    if (import.meta.env.DEV) return;
    const { registerSW } = await import('virtual:pwa-register');
    update = registerSW({
      immediate: true,
      onNeedRefresh() { needRefresh = true; },
    });
  });
</script>

{#if needRefresh}
  <div class="banner" role="status">
    <span>Neue Version verfügbar</span>
    <button class="btn primary small" onclick={() => update?.(true)}>Neu laden</button>
    <button class="btn ghost small" onclick={() => (needRefresh = false)}>Später</button>
  </div>
{/if}

<style>
  .banner {
    position: fixed; z-index: 60; top: calc(8px + env(safe-area-inset-top)); left: 50%; transform: translateX(-50%);
    display: flex; gap: var(--s-2); align-items: center; padding: 6px 6px 6px 16px;
    background: var(--surface); border: 1px solid var(--border); border-radius: 14px; box-shadow: 0 6px 24px rgba(0,0,0,.12);
    font-weight: 600; font-size: 0.9rem; white-space: nowrap;
  }
</style>
