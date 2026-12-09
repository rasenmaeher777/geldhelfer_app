<script lang="ts">
  import Icon from './Icon.svelte';
  import { db, save } from '../lib/session.svelte';
  import { firstOpen, type Step } from '../lib/calc/assistant';
  import { href } from '../lib/router.svelte';

  let { steps }: { steps: Step[] } = $props();
  const next = $derived(firstOpen(steps));

  function mark(id: string, state: 'done' | 'na' | null) {
    if (state) db.settings.checklist[id] = state; else delete db.settings.checklist[id];
    save('settings');
  }
  function employer(v: 'yes' | 'no') { db.settings.employerBenefits = v; save('settings'); }

  const statusLabel = { open: 'offen', done: 'erledigt', na: 'nicht zutreffend', later: 'später' } as const;
  const statusIcon = { open: 'dots', done: 'check', na: 'x', later: 'dots' } as const;
</script>

<section class="card stack assistant">
  <div class="card-title">Nächster Schritt</div>
  {#if next}
    <div class="next">
      <h2>{next.title}</h2>
      <p>{next.detail}</p>
      <div class="row">
        {#if next.question}
          <button class="btn primary small" onclick={() => employer('yes')}>Ja, gibt es</button>
          <button class="btn small" onclick={() => employer('no')}>Nein</button>
        {:else}
          <button class="btn primary small" onclick={() => mark(next.id, 'done')}><Icon name="check" size={16} /> Erledigt</button>
          <button class="btn small" onclick={() => mark(next.id, 'na')}>Trifft nicht zu</button>
        {/if}
        <a class="btn ghost small" href={href(`/knowledge/${next.article}`)}>Mehr erfahren</a>
      </div>
    </div>
  {:else}
    <p>Alle Punkte der Checkliste sind erledigt. 🎉</p>
  {/if}
  <details>
    <summary>Checkliste ({steps.filter((s) => s.status === 'done' || s.status === 'na').length}/{steps.length})</summary>
    <ol class="list steps">
      {#each steps as s (s.id)}
        <li class="step" data-status={s.status}>
          <span class="st" role="img" aria-label={statusLabel[s.status]}><Icon name={statusIcon[s.status]} size={14} /></span>
          <span class="grow">
            <a href={href(`/knowledge/${s.article}`)}>{s.title}</a>
            <small class="muted d-block">{statusLabel[s.status]}{s.manual ? ' (manuell)' : ''}</small>
          </span>
          {#if s.manual}<button class="btn ghost small" onclick={() => mark(s.id, null)}>Zurücksetzen</button>
          {:else if s.status === 'open' || s.status === 'later'}<button class="btn ghost small" onclick={() => mark(s.id, 'done')}>Abhaken</button>{/if}
        </li>
      {/each}
    </ol>
  </details>
  <p class="disclaimer">Allgemeine Regel, keine Anlageberatung.</p>
</section>

<style>
  .assistant { border-left: 3px solid var(--accent); }
  .next h2 { font-size: 1.2rem; margin-bottom: var(--s-2); }
  .next p { color: var(--text-2); }
  summary { cursor: pointer; font-weight: 550; min-height: 32px; }
  .step { display: flex; gap: var(--s-3); align-items: center; padding: var(--s-2) 0; }
  .st { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); color: var(--text-2); flex: none; }
  .step[data-status='done'] .st { background: var(--accent); color: var(--on-accent); }
  .step[data-status='na'] a { color: var(--text-2); }
  .step .grow { min-width: 0; hyphens: auto; }
  .d-block { display: block; }
  .disclaimer { margin: 0; }
</style>
