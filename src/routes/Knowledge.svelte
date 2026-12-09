<script lang="ts">
  import TableScroll from '../components/TableScroll.svelte';
  import EmptyState from '../components/EmptyState.svelte';
  import BackLink from './settings/BackLink.svelte';
  import Hub from './knowledge/Hub.svelte';
  import Glossary from './knowledge/Glossary.svelte';
  import { CHECK_HINT, STAND, findArticle } from '../lib/knowledge/articles';
  import { href, route } from '../lib/router.svelte';

  const article = $derived(route.parts[1] && route.parts[1] !== 'glossar' ? findArticle(route.parts[1]) : undefined);
</script>

{#if article}
  <BackLink to="/knowledge" label="Wissen" />
  <article class="stack art">
    <header>
      <h1>{article.title}</h1>
      <p class="muted">{STAND}</p>
    </header>
    {#each article.blocks as b, i (i)}
      {#if b.type === 'h'}<h2>{b.text}</h2>
      {:else if b.type === 'p'}<p>{b.text}</p>
      {:else if b.type === 'note'}<div class="notice">{b.text}</div>
      {:else if b.type === 'list'}<ul>{#each b.items as it (it)}<li>{it}</li>{/each}</ul>
      {:else if b.type === 'table'}
        <TableScroll label="Tabelle" class="card flat"><table class="table">
          <thead><tr>{#each b.head as h (h)}<th>{h}</th>{/each}</tr></thead>
          <tbody>{#each b.rows as r, ri (ri)}<tr>{#each r as c, ci (ci)}<td>{c}</td>{/each}</tr>{/each}</tbody>
        </table></TableScroll>
      {:else if b.type === 'forms'}
        <div class="grid cols-2 forms">
          {#each b.items as f (f.name)}
            <section class="card form">
              <h3>{f.name}</h3>
              <dl>
                <dt>Sicherheit</dt><dd>{f.safety}</dd>
                <dt>Verfügbarkeit</dt><dd>{f.availability}</dd>
                <dt>Ertrag</dt><dd>{f.return}</dd>
                <dt>Typischer Zweck</dt><dd>{f.purpose}</dd>
              </dl>
              {#if f.notes.length}<ul class="notes">{#each f.notes as n (n)}<li>{n}</li>{/each}</ul>{/if}
            </section>
          {/each}
        </div>
      {/if}
    {/each}
    <div class="notice warn">{CHECK_HINT}</div>
  </article>
{:else if route.parts[1] === 'glossar'}
  <Glossary />
{:else if route.parts[1]}
  <BackLink to="/knowledge" label="Wissen" />
  <div class="card"><EmptyState icon="search" title="Artikel nicht gefunden" text="Diesen Wissensartikel gibt es nicht (mehr)." /></div>
{:else}
  <Hub />
{/if}

<style>
  .art { max-width: 820px; }
  .art h1 { margin-bottom: 4px; }
  .art h2 { margin-top: var(--s-4); }
  .art p, .art li { line-height: 1.65; }
  .art ul { margin: 0; padding-left: 1.2em; }
  .art :global(.table-wrap.flat) { padding: 0; }
  .form h3 { margin-bottom: var(--s-3); }
  dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 4px var(--s-3); margin: 0; font-size: 0.92rem; }
  dt { color: var(--text-3); font-weight: 550; }
  dd { margin: 0; overflow-wrap: break-word; hyphens: auto; }
  /* Neben der Seitenleiste ist bis 1100 px nur Platz für eine Spalte */
  @media (max-width: 1099px) { .forms { grid-template-columns: minmax(0, 1fr); } }
  .form { container-type: inline-size; }
  @container (max-width: 300px) { dl { grid-template-columns: minmax(0, 1fr); } dd { margin-bottom: 6px; } }
  .notes { font-size: 0.88rem; color: var(--text-2); margin-top: var(--s-3) !important; }
</style>
