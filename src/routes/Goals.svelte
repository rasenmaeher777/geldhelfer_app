<script lang="ts">
  import PageHeader from '../components/PageHeader.svelte';
  import InfoTip from '../components/InfoTip.svelte';
  import PageIntro from '../components/PageIntro.svelte';
  import Amount from '../components/Amount.svelte';
  import Icon from '../components/Icon.svelte';
  import GoalEditor from './goals/GoalEditor.svelte';
  import { allTx, db } from '../lib/session.svelte';
  import { emergencyStatus, livingFor } from '../lib/calc/summary';
  import { checkGoals, monthsUntil } from '../lib/calc/goals';
  import { goalViews } from '../lib/views';
  import { formatDate, todayIso } from '../lib/dates';
  import { formatCents, formatPercent } from '../lib/money';
  import type { Goal } from '../lib/types';

  const today = todayIso();
  const txs = $derived(allTx());
  const living = $derived(livingFor(db, txs, today));
  const em = $derived(emergencyStatus(db, txs, living));
  const views = $derived(goalViews(db, txs, em, today));
  const check = $derived(checkGoals(views, living.freeSavings, (c) => formatCents(c, { whole: true })));
  let open = $state(false);
  let editing: Goal | null = $state(null);

  function edit(g: Goal | null) { editing = g; open = true; }
</script>

<PageHeader title="Sparziele" eyebrow="Was plane ich?" info="sparziel" subtitle="Aus Wünschen werden Pläne: Wie viel musst du pro Monat zurücklegen?">
  {#snippet actions()}<button class="btn primary" onclick={() => edit(null)}><Icon name="plus" size={18} /> Sparziel</button>{/snippet}
</PageHeader>

<PageIntro id="goals" icon="target" tone="green" steps={[
  'Zuerst den Notgroschen füllen (3–6 Monatsausgaben).',
  'Dann Ziele für bekannte Ausgaben anlegen: Urlaub, Auto, Möbel …',
  'Die App rechnet die nötige Monatsrate aus – richte dafür einen Dauerauftrag ein.',
]}>
  <p>Ein Sparziel ist ein Topf mit Betrag und Wunschtermin. Die Summe der Monatsraten sollte kleiner sein als das, was am Monatsende übrig bleibt.</p>
</PageIntro>

<div class="stack">
  <div class="notice" class:accent={check.ok} class:warn={!check.ok}>{check.message}</div>
  <div class="grid cols-2">
    {#each views as v (v.goal.id)}
      <button class="card goal" onclick={() => edit(v.goal)}>
        <div class="row between">
          <h2>{v.goal.name}</h2>
          {#if v.goal.kind === 'emergency'}<span class="chip accent">automatisch</span>{/if}
        </div>
        <div class="row between amounts">
          <span class="kpi small"><Amount cents={v.current} colored={false} /></span>
          <span class="muted">von {formatCents(v.target, { whole: true })}</span>
        </div>
        <div class="progress" role="progressbar" aria-valuenow={Math.round(v.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Fortschritt {v.goal.name}"><div style:width="{v.progress * 100}%"></div></div>
        <div class="row between meta">
          <span class="muted">{formatPercent(v.progress)}{#if v.goal.targetDate} · bis {formatDate(v.goal.targetDate)} ({monthsUntil(v.goal.targetDate, today)} Monate){/if}</span>
          {#if v.monthly != null && v.monthly > 0}<strong>{formatCents(v.monthly)}/Monat</strong>
          {:else if v.target > 0 && v.current >= v.target}<span class="positive">erreicht ✓</span>
          {:else if v.target > v.current}<span class="muted">ohne Zieldatum</span>{/if}
        </div>
      </button>
    {/each}
  </div>
</div>

<GoalEditor bind:open goal={editing} />

<style>
  .goal { all: unset; box-sizing: border-box; cursor: pointer; display: flex; flex-direction: column; gap: var(--s-3); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-card); padding: var(--s-5); box-shadow: var(--shadow-card); }
  .goal:hover { border-color: var(--text-3); }
  .goal:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .goal h2 { margin: 0; }
  .kpi.small { font-size: 1.5rem; }
  .amounts { align-items: baseline; }
  .meta { font-size: 0.9rem; }
</style>
