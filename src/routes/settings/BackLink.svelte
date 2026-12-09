<script lang="ts">
  import Icon from '../../components/Icon.svelte';
  import { href } from '../../lib/router.svelte';
  let { to = '/settings', label = 'Einstellungen' }: { to?: string; label?: string } = $props();
</script>

<a class="back" href={href(to)}><Icon name="chevron-left" size={18} /> {label}</a>

<style>
  .back { display: inline-flex; align-items: center; gap: 4px; color: var(--text-2); text-decoration: none; margin-bottom: var(--s-2); min-height: 36px; font-weight: 550; }
</style>
