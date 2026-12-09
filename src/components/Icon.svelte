<script lang="ts">
  import { ICONS } from './icons';
  let { name, size = 20, label }: { name: string; size?: number; label?: string } = $props();
  const paths = $derived(ICONS[name] ?? ICONS.dots!);
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.75"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden={label ? undefined : 'true'}
  role={label ? 'img' : undefined}
  aria-label={label}
  focusable="false"
>
  {#each paths as d (d)}<path {d} />{/each}
</svg>

<style>
  svg { flex: none; display: block; }
</style>
