<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '../../components/Icon.svelte';
  import PageHeader from '../../components/PageHeader.svelte';
  import BackLink from '../settings/BackLink.svelte';
  import { GLOSSARY } from '../../lib/knowledge/glossary';
  import { href, route } from '../../lib/router.svelte';

  let query = $state('');
  const focus = route.query.get('g');
  const norm = (s: string) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
  const sorted = [...GLOSSARY].sort((a, b) => a.term.localeCompare(b.term, 'de'));
  const list = $derived(query.trim() ? sorted.filter((g) => norm(`${g.term} ${g.what} ${g.why}`).includes(norm(query.trim()))) : sorted);
  const letters = $derived([...new Set(list.map((g) => g.term[0]!.toUpperCase()))]);

  function jump(id: string) { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  onMount(() => { if (focus) setTimeout(() => jump(`g-${focus}`), 50); });
</script>

<BackLink to="/knowledge" label="Wissen" />
<PageHeader title="Begriffe von A bis Z" eyebrow="Lernen" subtitle="Alle Fachbegriffe der App in einfachen Worten." />

<label class="search"><span class="sr-only">Begriff suchen</span>
  <Icon name="search" size={18} />
  <input type="search" bind:value={query} placeholder="Begriff suchen …" />
</label>
<nav class="az" aria-label="Buchstaben">
  {#each letters as l (l)}<button onclick={() => jump(`l-${l}`)}>{l}</button>{/each}
</nav>

<div class="stack">
  {#each letters as l (l)}
    <section id="l-{l}" class="letter">
      <h2 class="lt">{l}</h2>
      <div class="entries">
        {#each list.filter((g) => g.term[0]!.toUpperCase() === l) as g (g.id)}
          <article class="card entry" id="g-{g.id}" class:focus={focus === g.id}>
            <h3>{g.term}</h3>
            <p><span class="k">Was ist das?</span> {g.what}</p>
            <p><span class="k">Wozu?</span> {g.why}</p>
            {#if g.good}<p class="good"><span class="k">Richtwert:</span> {g.good}</p>{/if}
            {#if g.link}<a class="btn small self-start" href={href(g.link.path)}>{g.link.label} <Icon name="chevron-right" size={14} /></a>{/if}
          </article>
        {/each}
      </div>
    </section>
  {/each}
</div>

<style>
  .search { position: relative; display: block; margin-bottom: var(--s-3); }
  .search :global(svg) { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--text-3); }
  .search input { padding-left: 38px; }
  .az { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: var(--s-4); }
  .az button { width: 34px; height: 34px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface); font-weight: 700; cursor: pointer; }
  .az button:hover { background: var(--violet-soft); border-color: var(--violet); }
  .letter { scroll-margin-top: 70px; }
  .lt { color: var(--violet); font-size: 1.4rem; margin-bottom: var(--s-2); }
  .entries { display: grid; gap: var(--s-3); grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); }
  .entry { display: flex; flex-direction: column; gap: 6px; scroll-margin-top: 70px; border-left: 4px solid var(--violet); }
  .entry.focus { box-shadow: 0 0 0 3px var(--violet-soft); }
  .entry p { margin: 0; line-height: 1.55; font-size: 0.93rem; }
  .k { font-weight: 700; color: var(--text-2); }
  .good { background: var(--positive-soft); border-radius: 8px; padding: 6px 10px; }
  .self-start { align-self: flex-start; margin-top: 4px; }
</style>
