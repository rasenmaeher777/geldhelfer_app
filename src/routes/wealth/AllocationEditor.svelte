<script lang="ts">
  import { db, save } from '../../lib/session.svelte';
  import { ASSET_CLASSES } from '../../lib/types';
  import { formatNumber } from '../../lib/money';

  const total = $derived(ASSET_CLASSES.reduce((s, c) => s + (db.settings.targetAllocation[c.value] ?? 0), 0));

  function set(cls: string, v: string) {
    const n = Math.max(0, Math.min(100, Number(v.replace(',', '.')) || 0));
    (db.settings.targetAllocation as Record<string, number>)[cls] = n;
    save('settings');
  }
</script>

<div class="alloc">
  {#each ASSET_CLASSES as c (c.value)}
    <label class="field"><span>{c.label}</span>
      <div class="pct"><input class="num" type="number" min="0" max="100" step="1" inputmode="numeric" value={db.settings.targetAllocation[c.value] ?? 0} onchange={(e) => set(c.value, (e.currentTarget as HTMLInputElement).value)} /><span>%</span></div>
    </label>
  {/each}
</div>
<p class:negative={Math.abs(total - 100) > 0.01} class="sum">Summe: {formatNumber(total)} %{#if Math.abs(total - 100) > 0.01} – sollte 100 % ergeben{/if}</p>

<style>
  .alloc { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: var(--s-3); }
  .pct { position: relative; }
  .pct span { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); color: var(--text-3); }
  .pct input { padding-right: 30px; }
  .sum { margin: 0; font-size: 0.9rem; }
</style>
