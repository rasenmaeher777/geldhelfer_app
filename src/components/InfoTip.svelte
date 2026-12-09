<script lang="ts">
  import type { Snippet } from 'svelte';
  import Modal from './Modal.svelte';
  import { glossaryEntry } from '../lib/knowledge/glossary';
  import { href } from '../lib/router.svelte';

  /**
   * Kleiner ⓘ-Button. Öffnet eine Erklärung aus dem Glossar: Was ist das? Wozu brauche ich das? Richtwert.
   * Optional zeigt `children` die Berechnung mit den eigenen Zahlen.
   */
  let { id, children, size = 'md' }: { id: string; children?: Snippet; size?: 'sm' | 'md' } = $props();
  const e = $derived(glossaryEntry(id));
  let open = $state(false);
</script>

{#if e}
  <button type="button" class="info-btn {size}" aria-label="Was bedeutet „{e.term}“?" title="Erklärung" onclick={(ev) => { ev.preventDefault(); ev.stopPropagation(); open = true; }}><span aria-hidden="true">i</span></button>
  <Modal bind:open title={e.term}>
    <div class="stack expl">
      <section>
        <h3><span class="n">1</span> Was ist das?</h3>
        <p>{e.what}</p>
      </section>
      <section>
        <h3><span class="n">2</span> Wozu brauche ich das?</h3>
        <p>{e.why}</p>
      </section>
      {#if e.good}
        <div class="good"><strong>Richtwert:</strong> {e.good}</div>
      {/if}
      {#if children}
        <section class="mine">
          <h3><span class="n">3</span> Mit deinen Zahlen</h3>
          {@render children()}
        </section>
      {/if}
      <div class="row">
        {#if e.link}<a class="btn small" href={href(e.link.path)} onclick={() => (open = false)}>{e.link.label}</a>{/if}
        <a class="btn ghost small" href={href('/knowledge/glossar')} onclick={() => (open = false)}>Alle Begriffe</a>
      </div>
    </div>
  </Modal>
{/if}

<style>
  .info-btn {
    display: inline-grid; place-items: center; flex: none;
    width: 22px; height: 22px; border-radius: 50%; padding: 0;
    border: 1.5px solid var(--info); background: var(--info-soft); color: var(--info);
    font: italic 700 0.78rem/1 Georgia, 'Times New Roman', serif;
    cursor: pointer; vertical-align: middle; margin-left: 6px;
    position: relative;
    transition: transform var(--duration), background var(--duration);
  }
  /* größere Tippfläche ohne größeres Symbol */
  .info-btn::after { content: ''; position: absolute; inset: -11px; }
  .info-btn:hover { background: var(--info); color: #fff; transform: scale(1.08); }
  .info-btn.sm { width: 18px; height: 18px; font-size: 0.68rem; }
  .expl h3 { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; font-size: 0.95rem; }
  .expl p { margin: 0; line-height: 1.6; color: var(--text-2); }
  .n { width: 22px; height: 22px; border-radius: 50%; display: inline-grid; place-items: center; background: var(--info-soft); color: var(--info); font-size: 0.75rem; font-weight: 700; }
  .good { background: var(--positive-soft); border-left: 3px solid var(--positive); padding: 10px 14px; border-radius: 10px; font-size: 0.92rem; }
  .mine { background: var(--surface-2); padding: 12px 14px; border-radius: 10px; }
  .mine :global(p) { color: var(--text); }
</style>
