<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  /**
   * Farbiger Erklärkasten oben auf einer Seite: „Worum geht's hier?“ – einklappbar, Zustand je Seite im Browser gemerkt.
   */
  let { id, title = 'Worum geht’s hier?', icon = 'info', steps = [], children, tone = 'blue' }:
    { id: string; title?: string; icon?: string; steps?: string[]; children?: Snippet; tone?: 'blue' | 'accent' | 'green' | 'violet' } = $props();

  const key = $derived(`gh-intro-${id}`);
  function read(): boolean {
    try { return localStorage.getItem(`gh-intro-${id}`) === 'closed'; } catch { return false; }
  }
  let closed = $state(read());
  function toggle() {
    closed = !closed;
    try { if (closed) localStorage.setItem(key, 'closed'); else localStorage.removeItem(key); } catch { /* ohne Speicher einfach offen */ }
  }
</script>

{#if closed}
  <button class="reopen" onclick={toggle}><Icon name="info" size={16} /> Erklärung zu dieser Seite anzeigen</button>
{:else}
  <section class="intro {tone}" aria-label={title}>
    <div class="ic"><Icon name={icon} size={22} /></div>
    <div class="grow body">
      <div class="row between head">
        <h2>{title}</h2>
        <button class="btn ghost small" onclick={toggle} aria-label="Erklärung ausblenden">Ausblenden</button>
      </div>
      {#if children}<div class="txt">{@render children()}</div>{/if}
      {#if steps.length}
        <ol class="steps">{#each steps as s, i (i)}<li><span class="n">{i + 1}</span><span>{s}</span></li>{/each}</ol>
      {/if}
    </div>
  </section>
{/if}

<style>
  .intro {
    --c: var(--info); --cs: var(--info-soft);
    display: flex; gap: var(--s-4); align-items: flex-start;
    background: var(--cs); border: 1px solid color-mix(in srgb, var(--c) 25%, transparent);
    border-radius: 16px; padding: var(--s-4) var(--s-5); margin-bottom: var(--s-5);
  }
  .intro.accent { --c: var(--accent-strong); --cs: var(--accent-soft); }
  .intro.green { --c: var(--positive); --cs: var(--positive-soft); }
  .intro.violet { --c: var(--violet); --cs: var(--violet-soft); }
  .ic { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; background: var(--surface); color: var(--c); flex: none; }
  .head { gap: var(--s-2); flex-wrap: nowrap; }
  h2 { font-size: 1.02rem; }
  .txt { color: var(--text); line-height: 1.6; margin-top: 2px; }
  .txt :global(p) { margin: 0 0 6px; }
  .txt :global(p:last-child) { margin: 0; }
  .steps { list-style: none; padding: 0; margin: var(--s-3) 0 0; display: grid; gap: 8px; }
  @media (min-width: 900px) { .steps { grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); } }
  .steps li { display: flex; gap: 10px; align-items: flex-start; font-size: 0.92rem; background: var(--surface); border-radius: 10px; padding: 8px 12px; }
  .n { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; background: var(--c); color: #fff; font-size: 0.75rem; font-weight: 700; flex: none; }
  .reopen { display: inline-flex; align-items: center; gap: 6px; background: none; border: 0; color: var(--info); font-weight: 550; cursor: pointer; padding: 4px 0; margin-bottom: var(--s-4); font-size: 0.9rem; }
  @media (max-width: 560px) { .ic { display: none; } .intro { padding: var(--s-4); } }
</style>
