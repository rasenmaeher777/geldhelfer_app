<script lang="ts">
  import { toasts, dismissToast } from '../lib/toast.svelte';
  import Icon from './Icon.svelte';
</script>

<div class="toasts" aria-live="polite" role="status">
  {#each toasts.items as t (t.id)}
    <div class="toast" class:error={t.kind === 'error'}>
      <Icon name={t.kind === 'error' ? 'alert' : 'check'} size={18} />
      <span class="grow">{t.text}</span>
      <button class="btn ghost small" onclick={() => dismissToast(t.id)} aria-label="Hinweis schließen"><Icon name="x" size={16} /></button>
    </div>
  {/each}
</div>

<style>
  .toasts { position: fixed; z-index: 50; left: 50%; transform: translateX(-50%); bottom: calc(var(--tabbar-h) + 12px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 8px; width: min(480px, calc(100vw - 24px)); pointer-events: none; }
  @media (min-width: 768px) { .toasts { bottom: 24px; } }
  .toast { pointer-events: auto; display: flex; align-items: center; gap: 10px; padding: 8px 8px 8px 14px; background: var(--text); color: var(--bg); border-radius: 12px; font-size: 0.92rem; }
  .toast.error :global(svg) { color: var(--negative); }
  .toast :global(.btn) { color: var(--bg); }
</style>
