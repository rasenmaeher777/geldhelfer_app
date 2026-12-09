<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  import Logo from './Logo.svelte';
  import { NAV, TABS } from '../lib/nav';
  import { href, route } from '../lib/router.svelte';
  import { app, lock, sync } from '../lib/session.svelte';

  let { children }: { children: Snippet } = $props();

  const active = (p: string) => route.path === p || route.path.startsWith(p + '/');
  const tabActive = (match: string[]) => match.some((m) => active(m));
</script>

<a class="skip" href="#main">Zum Inhalt springen</a>

<div class="shell">
  <aside class="sidebar" aria-label="Hauptnavigation">
    <div class="brand"><Logo size={30} /><span>Geldhelfer</span></div>
    <nav>
      <ul class="list">
        {#each NAV as item (item.path)}
          <li>
            <a href={href(item.path)} class:active={active(item.path)} aria-current={active(item.path) ? 'page' : undefined}>
              <Icon name={item.icon} /> <span>{item.label}</span>
            </a>
          </li>
        {/each}
      </ul>
    </nav>
    <div class="side-foot">
      <div class="sync" title={sync.error || 'Synchronisationsstatus'}>
        {#if !app.online}<Icon name="cloud-off" size={16} /> Offline – Änderungen werden später gesendet
        {:else if sync.error}<Icon name="alert" size={16} /> <span class="negative">{sync.error}</span>
        {:else if sync.pending > 0}<Icon name="cloud" size={16} /> Wird gespeichert …
        {:else}<Icon name="check" size={16} /> Verschlüsselt gespeichert{/if}
      </div>
      <button class="btn block" onclick={lock}><Icon name="lock" size={18} /> Sperren</button>
    </div>
  </aside>

  <header class="topbar">
    <div class="brand"><Logo size={26} /><span>Geldhelfer</span></div>
    <div class="row">
      {#if !app.online}<span class="chip" title="Offline"><Icon name="cloud-off" size={14} /> Offline</span>
      {:else if sync.pending > 0}<span class="chip"><Icon name="cloud" size={14} /> Speichern</span>{/if}
      <button class="btn ghost icon" onclick={lock} aria-label="Sperren"><Icon name="lock" /></button>
    </div>
  </header>

  <main id="main" tabindex="-1">
    {#if sync.error}<div class="notice error mobile-only" role="alert">{sync.error}</div>{/if}
    {@render children()}
  </main>

  <nav class="tabbar" aria-label="Hauptnavigation">
    {#each TABS as t (t.path)}
      <a href={href(t.path)} class:active={tabActive(t.match)} aria-current={tabActive(t.match) ? 'page' : undefined}>
        <Icon name={t.icon} size={22} />
        <span>{t.label}</span>
      </a>
    {/each}
  </nav>
</div>

<style>
  .skip { position: absolute; left: -9999px; top: 8px; z-index: 100; background: var(--accent); color: var(--on-accent); padding: 8px 12px; border-radius: 8px; }
  .skip:focus { left: 8px; }

  .shell { min-height: 100dvh; }
  main {
    outline: none;
    padding: var(--s-4) var(--s-4) calc(var(--tabbar-h) + var(--s-8) + env(safe-area-inset-bottom));
    padding-left: max(var(--s-4), env(safe-area-inset-left));
    padding-right: max(var(--s-4), env(safe-area-inset-right));
    max-width: 1200px;
    margin: 0 auto;
  }
  .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; }

  .topbar {
    position: sticky; top: 0; z-index: 20;
    display: flex; align-items: center; justify-content: space-between;
    padding: env(safe-area-inset-top) var(--s-2) 0 var(--s-4);
    min-height: calc(52px + env(safe-area-inset-top));
    background: color-mix(in srgb, var(--bg) 88%, transparent);
    backdrop-filter: saturate(1.4) blur(12px);
    -webkit-backdrop-filter: saturate(1.4) blur(12px);
    border-bottom: 1px solid var(--border);
  }

  .tabbar {
    position: fixed; z-index: 20; left: 0; right: 0; bottom: 0;
    display: grid; grid-template-columns: repeat(5, 1fr);
    padding: 4px max(4px, env(safe-area-inset-right)) env(safe-area-inset-bottom) max(4px, env(safe-area-inset-left));
    background: color-mix(in srgb, var(--surface) 92%, transparent);
    backdrop-filter: saturate(1.4) blur(12px);
    -webkit-backdrop-filter: saturate(1.4) blur(12px);
    border-top: 1px solid var(--border);
  }
  .tabbar a {
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
    min-height: 52px; font-size: 0.7rem; font-weight: 550; color: var(--text-3); text-decoration: none; border-radius: 10px;
  }
  .tabbar a.active { color: var(--text); }
  .tabbar a.active :global(svg) { color: var(--accent-strong); }

  .sidebar { display: none; }

  @media (min-width: 768px) {
    .topbar, .tabbar, .mobile-only { display: none; }
    .shell { display: grid; grid-template-columns: var(--sidebar-w) minmax(0, 1fr); }
    .sidebar {
      display: flex; flex-direction: column; gap: var(--s-4);
      position: sticky; top: 0; height: 100dvh; overflow-y: auto;
      padding: var(--s-5) var(--s-3);
      border-right: 1px solid var(--border);
      background: var(--surface);
    }
    .sidebar .brand { padding: 0 var(--s-3) var(--s-3); font-size: 1.05rem; }
    .sidebar nav a {
      display: flex; align-items: center; gap: var(--s-3);
      padding: 9px var(--s-3); border-radius: var(--radius-control);
      color: var(--text-2); text-decoration: none; font-weight: 550; font-size: 0.95rem;
    }
    .sidebar nav a:hover { background: var(--surface-2); color: var(--text); }
    .sidebar nav a.active { background: var(--accent-soft); color: var(--text); }
    .sidebar nav a.active :global(svg) { color: var(--accent-strong); }
    .sidebar .list > li { border: 0; }
    .side-foot { margin-top: auto; display: flex; flex-direction: column; gap: var(--s-3); padding: 0 var(--s-1); }
    .sync { display: flex; gap: 6px; align-items: center; font-size: 0.78rem; color: var(--text-3); }
    main { padding: var(--s-8) var(--s-8) var(--s-12); width: 100%; }
  }
</style>
