<script lang="ts">
  import { passphraseStrength } from '../lib/crypto/recovery';
  import Icon from './Icon.svelte';
  let { value = $bindable(''), label = 'Tresor-Passphrase', showMeter = false, autocomplete = 'current-password', id }:
    { value: string; label?: string; showMeter?: boolean; autocomplete?: 'current-password' | 'new-password' | 'off'; id: string } = $props();
  let visible = $state(false);
  const s = $derived(passphraseStrength(value));
</script>

<div class="pf">
  <label class="field" for={id}><span>{label}</span></label>
  <div class="wrap">
    <input {id} type={visible ? 'text' : 'password'} bind:value {autocomplete} autocapitalize="off" spellcheck="false" />
    <button type="button" class="btn ghost icon eye" onclick={() => (visible = !visible)} aria-label={visible ? 'Passphrase verbergen' : 'Passphrase anzeigen'}>
      <Icon name={visible ? 'eye-off' : 'eye'} size={18} />
    </button>
  </div>
  {#if showMeter && value}
    <div class="meter" aria-hidden="true">
      {#each [0, 1, 2, 3] as i (i)}<span class:on={s.score > i} class:weak={s.score <= 1}></span>{/each}
    </div>
    <small aria-live="polite">Stärke: <strong>{s.label}</strong> – {s.hint}</small>
  {/if}
</div>

<style>
  .pf { display: flex; flex-direction: column; gap: var(--s-1); }
  .pf label { font-size: 0.9rem; }
  .wrap { position: relative; }
  .wrap input { padding-right: 48px; }
  .eye { position: absolute; right: 0; top: 0; color: var(--text-2); }
  .meter { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; margin-top: 4px; }
  .meter span { height: 4px; border-radius: 4px; background: var(--surface-2); }
  .meter span.on { background: var(--accent); }
  .meter span.on.weak { background: var(--negative); }
</style>
