<script lang="ts">
  import { addMonths, formatMonth, type MonthKey } from '../lib/dates';
  import Icon from './Icon.svelte';
  let { month = $bindable(), max }: { month: MonthKey; max?: MonthKey } = $props();
</script>

<div class="mp" role="group" aria-label="Monat wählen">
  <button class="btn ghost icon" aria-label="Vorheriger Monat" onclick={() => (month = addMonths(month, -1))}><Icon name="chevron-left" /></button>
  <span class="label" aria-live="polite">{formatMonth(month)}</span>
  <button class="btn ghost icon" aria-label="Nächster Monat" disabled={!!max && month >= max} onclick={() => (month = addMonths(month, 1))}><Icon name="chevron-right" /></button>
</div>

<style>
  .mp { display: inline-flex; align-items: center; gap: var(--s-1); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-control); }
  .label { min-width: 9.5em; text-align: center; font-weight: 600; font-variant-numeric: tabular-nums; }
</style>
