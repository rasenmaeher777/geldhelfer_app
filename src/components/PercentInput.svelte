<script lang="ts">
  import { formatNumber, parseDecimal } from '../lib/money';
  /** Prozent-Eingabe; value als Dezimalzahl (0.05 = 5 %). */
  let { value = $bindable(), label, id, min = -50, max = 100 }: { value: number; label: string; id: string; min?: number; max?: number } = $props();
  let text = $state(formatNumber(value * 100, 3));
  let last = value;
  $effect(() => { if (value !== last) { text = formatNumber(value * 100, 3); last = value; } });
  function onInput() {
    const n = parseDecimal(text);
    if (n != null && n >= min && n <= max) { value = n / 100; last = value; }
  }
</script>

<label class="field" for={id}><span>{label}</span>
  <div class="wrap"><input {id} class="num" inputmode="decimal" bind:value={text} oninput={onInput} /><span aria-hidden="true">%</span></div>
</label>

<style>
  .wrap { position: relative; }
  .wrap input { padding-right: 30px; }
  .wrap span { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); color: var(--text-3); }
</style>
