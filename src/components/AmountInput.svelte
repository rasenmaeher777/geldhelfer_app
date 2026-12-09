<script lang="ts">
  import { centsToInput, parseAmount } from '../lib/money';
  let { value = $bindable(), label, id, required = false, allowNegative = false, placeholder = '0,00', hint = '' }:
    { value: number | null; label: string; id: string; required?: boolean; allowNegative?: boolean; placeholder?: string; hint?: string } = $props();

  let text = $state(centsToInput(value));
  let invalid = $state(false);
  let lastEmitted: number | null = value;

  $effect(() => {
    // externe Änderungen übernehmen
    if (value !== lastEmitted) { text = centsToInput(value); lastEmitted = value; invalid = false; }
  });

  function onInput() {
    const t = text.trim();
    if (!t) { invalid = required; value = null; lastEmitted = null; return; }
    const c = parseAmount(t, 'de');
    invalid = c == null || (!allowNegative && c < 0);
    if (!invalid) { value = c; lastEmitted = c; }
  }
</script>

<label class="field" for={id}>
  <span>{label}</span>
  <div class="wrap">
    <input {id} class="num" type="text" inputmode="decimal" autocomplete="off" bind:value={text} oninput={onInput} {placeholder} {required}
      aria-invalid={invalid} aria-describedby={hint || invalid ? `${id}-hint` : undefined} />
    <span class="cur" aria-hidden="true">€</span>
  </div>
  {#if invalid}<small id="{id}-hint" class="negative">Bitte einen gültigen Betrag eingeben (z. B. 1.234,56).</small>
  {:else if hint}<small id="{id}-hint">{hint}</small>{/if}
</label>

<style>
  .wrap { position: relative; }
  .wrap input { padding-right: 32px; }
  .cur { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); color: var(--text-3); pointer-events: none; }
  input[aria-invalid='true'] { border-color: var(--negative); }
</style>
