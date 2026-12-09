<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  let { open = $bindable(false), title, children, footer, wide = false }:
    { open: boolean; title: string; children: Snippet; footer?: Snippet; wide?: boolean } = $props();

  let dialog: HTMLDialogElement | undefined = $state();

  $effect(() => {
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  });
</script>

<dialog bind:this={dialog} class:wide onclose={() => (open = false)} onclick={(e) => { if (e.target === dialog) open = false; }} aria-labelledby="dlg-title">
  {#if open}
    <div class="sheet">
      <header>
        <h2 id="dlg-title">{title}</h2>
        <button class="btn ghost icon" aria-label="Schließen" onclick={() => (open = false)}><Icon name="x" /></button>
      </header>
      <div class="body">{@render children()}</div>
      {#if footer}<footer>{@render footer()}</footer>{/if}
    </div>
  {/if}
</dialog>

<style>
  dialog {
    padding: 0; border: 1px solid var(--border); border-radius: 16px; background: var(--surface); color: var(--text);
    width: min(560px, calc(100vw - 32px)); max-height: min(88dvh, 900px);
    /* Dialoge können in Überschriften stecken (Info-Buttons): Schrift zurücksetzen */
    font: 400 1rem/1.5 var(--font); letter-spacing: normal; text-transform: none; text-align: left; font-style: normal; hyphens: manual;
  }
  dialog.wide { width: min(880px, calc(100vw - 32px)); }
  dialog::backdrop { background: var(--scrim); top: var(--top-cap); } /* Abdunkelung beginnt unterhalb der deckenden Top-Leiste */
  dialog[open] { animation: pop var(--duration) ease-out; }
  .sheet { display: flex; flex-direction: column; max-height: inherit; }
  header { display: flex; align-items: center; justify-content: space-between; padding: var(--s-4) var(--s-4) var(--s-2) var(--s-5); }
  .body { padding: var(--s-2) var(--s-5) var(--s-5); overflow-y: auto; }
  footer { display: flex; gap: var(--s-2); justify-content: flex-end; padding: var(--s-3) var(--s-5) var(--s-5); border-top: 1px solid var(--border); flex-wrap: wrap; }
  @keyframes pop { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }

  /* iPhone: Bottom Sheet */
  @media (max-width: 767px) {
    dialog, dialog.wide {
      width: 100vw; max-width: 100vw; margin: auto 0 0; border-radius: 18px 18px 0 0; border-bottom: 0;
      max-height: 92dvh;
    }
    footer { padding-bottom: calc(var(--s-5) + env(safe-area-inset-bottom)); }
    footer :global(.btn) { flex: 1 1 auto; }
    dialog[open] { animation: up var(--duration) ease-out; }
  }
  @keyframes up { from { transform: translateY(24px); opacity: 0.6; } to { transform: none; opacity: 1; } }
</style>
