<script lang="ts">
  import type { Snippet } from 'svelte';
  import Logo from '../../components/Logo.svelte';
  let { title, subtitle = '', children, wide = false }: { title: string; subtitle?: string; children: Snippet; wide?: boolean } = $props();
</script>

<main class="auth" id="main" tabindex="-1">
  <div class="panel" class:wide>
    <div class="brand"><Logo size={44} /><span>Geldhelfer</span></div>
    <h1>{title}</h1>
    {#if subtitle}<p class="muted">{subtitle}</p>{/if}
    {@render children()}
  </div>
</main>

<style>
  .auth {
    min-height: 100dvh; display: grid; place-items: center; grid-template-columns: minmax(0, 1fr);
    padding: calc(var(--s-6) + env(safe-area-inset-top)) var(--s-4) calc(var(--s-6) + env(safe-area-inset-bottom));
    outline: none;
  }
  .panel { width: min(420px, 100%); display: flex; flex-direction: column; gap: var(--s-4); }
  .panel.wide { width: min(560px, 100%); }
  .brand { display: flex; align-items: center; gap: var(--s-3); font-weight: 700; font-size: 1.15rem; margin-bottom: var(--s-4); }
  h1 { font-size: 1.5rem; }
  p { margin: 0; }
</style>
