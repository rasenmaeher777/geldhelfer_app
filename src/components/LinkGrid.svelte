<script lang="ts">
  import Icon from './Icon.svelte';
  import { href } from '../lib/router.svelte';
  let { items }: { items: { path: string; label: string; icon: string; text: string }[] } = $props();
</script>

<ul class="links">
  {#each items as it (it.path)}
    <li>
      <a href={href(it.path)} class="card link">
        <span class="ic"><Icon name={it.icon} /></span>
        <span class="grow"><strong>{it.label}</strong><small class="muted">{it.text}</small></span>
        <Icon name="chevron-right" />
      </a>
    </li>
  {/each}
</ul>

<style>
  .links { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s-3); }
  @media (min-width: 768px) { .links { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .link { display: flex; align-items: center; gap: var(--s-4); text-decoration: none; padding: var(--s-4); min-height: 64px; }
  .link:hover { border-color: var(--text-3); }
  .link .grow { display: flex; flex-direction: column; }
  .ic { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 10px; background: var(--accent-soft); color: var(--accent-strong); flex: none; }
</style>
