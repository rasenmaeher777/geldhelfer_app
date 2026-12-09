<script lang="ts">
  import TableScroll from '../components/TableScroll.svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import InfoTip from '../components/InfoTip.svelte';
  import PageIntro from '../components/PageIntro.svelte';
  import Icon from '../components/Icon.svelte';
  import Amount from '../components/Amount.svelte';
  import EmptyState from '../components/EmptyState.svelte';
  import CategoryDot from '../components/CategoryDot.svelte';
  import FixedEditor from './fixed/FixedEditor.svelte';
  import { db, save } from '../lib/session.svelte';
  import { isFixedActive, monthlyAmount } from '../lib/calc/common';
  import { categoryName } from '../lib/lookup';
  import { formatDate, monthName, todayIso } from '../lib/dates';
  import { formatCents } from '../lib/money';
  import { INTERVALS, type FixedCost, type FixedSuggestion } from '../lib/types';

  let open = $state(false);
  let editing: FixedCost | null = $state(null);
  let preset: Partial<FixedCost> | null = $state(null);
  let acceptingKey: string | null = null;

  const today = todayIso();
  const expenses = $derived(db.fixedCosts.filter((f) => f.direction === 'expense').sort((a, b) => monthlyAmount(b) - monthlyAmount(a)));
  const incomes = $derived(db.fixedCosts.filter((f) => f.direction === 'income'));
  const sumExp = $derived(expenses.filter((f) => isFixedActive(f, today)).reduce((s, f) => s + monthlyAmount(f), 0));
  const sumInc = $derived(incomes.filter((f) => isFixedActive(f, today)).reduce((s, f) => s + monthlyAmount(f), 0));

  const intervalLabel = (i: number) => INTERVALS.find((x) => x.value === i)?.label ?? '';
  const dueLabel = (f: { interval: number; dueDay: number; dueMonth: number }) => f.interval === 1 ? `am ${f.dueDay}.` : `am ${f.dueDay}. ${monthName(f.dueMonth)}`;

  function edit(f: FixedCost | null) { editing = f; preset = null; acceptingKey = null; open = true; }

  function accept(s: FixedSuggestion) {
    editing = null;
    acceptingKey = s.key + s.direction;
    preset = {
      name: s.label || categoryName(db, s.categoryId).replace('Unkategorisiert', ''),
      amountCents: s.amountCents, direction: s.direction, interval: s.interval, dueDay: s.dueDay, dueMonth: s.dueMonth,
      categoryId: s.categoryId, accountId: s.accountId, sourceKey: s.key,
    };
    open = true;
  }

  function onSaved() {
    if (!acceptingKey) return;
    db.suggestions = db.suggestions.filter((s) => s.key + s.direction !== acceptingKey);
    save('suggestions');
    acceptingKey = null;
  }

  function dismiss(s: FixedSuggestion) {
    db.suggestions = db.suggestions.filter((x) => x !== s && x.key + x.direction !== s.key + s.direction);
    if (!db.settings.dismissedSuggestions.includes(s.key)) db.settings.dismissedSuggestions.push(s.key);
    save('suggestions', 'settings');
  }
</script>

<PageHeader title="Fixkosten & Verträge" eyebrow="Was plane ich?" info="fixkosten" subtitle="Alle regelmäßigen Zahlungen – Miete, Versicherungen, Abos, Gehalt – auf einen Blick.">
  {#snippet actions()}<button class="btn primary" onclick={() => edit(null)}><Icon name="plus" size={18} /> Eintrag</button>{/snippet}
</PageHeader>

<PageIntro id="fixed" icon="repeat" tone="accent" steps={[
  'Nach einem Import schlägt die App erkannte regelmäßige Zahlungen vor – einfach bestätigen.',
  'Fehlende Verträge (z. B. jährliche Versicherung) mit „Vertrag“ ergänzen.',
  'Beträge werden auf den Monat umgerechnet: 120 € im Jahr = 10 € pro Monat.',
]}>
  <p>Fixkosten sind dein „Grundrauschen“: Sie fallen jeden Monat an, egal was du tust. Wer sie kennt, weiß, wie viel Geld schon verplant ist – und wo sich Kündigen oder Wechseln lohnt.</p>
</PageIntro>

<div class="stack">
  {#if db.suggestions.length}
    <section class="card stack">
      <h2><Icon name="sparkle" size={18} /> Erkannte wiederkehrende Zahlungen</h2>
      <p class="muted m0">Aus deinen Importen erkannt. Den Namen vergibst du selbst – die Gegenpartei wird nicht gespeichert.</p>
      <ul class="list">
        {#each db.suggestions as s (s.key + s.direction)}
          <li class="sugg">
            <div class="grow">
              <strong><Amount cents={s.direction === 'expense' ? -s.amountCents : s.amountCents} /></strong> {intervalLabel(s.interval)}, {dueLabel(s)}
              <div class="row tags"><CategoryDot id={s.categoryId} />{#if s.label}<span class="chip">{s.label}</span>{/if}<small class="muted">{s.count}× gesehen, zuletzt {formatDate(s.lastDate)}</small></div>
            </div>
            <div class="row">
              <button class="btn primary small" onclick={() => accept(s)}>Übernehmen</button>
              <button class="btn ghost small" onclick={() => dismiss(s)}>Ablehnen</button>
            </div>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <section class="grid cols-2">
    <div class="card red-top"><div class="card-title">Fixkosten pro Monat<InfoTip id="fixkosten" size="sm" /></div><div class="kpi"><Amount cents={-sumExp} colored={false} /></div><div class="kpi-sub">{formatCents(sumExp * 12, { whole: true })} im Jahr</div></div>
    <div class="card green-top"><div class="card-title">Wiederkehrende Einnahmen pro Monat</div><div class="kpi"><Amount cents={sumInc} /></div><div class="kpi-sub">{formatCents(sumInc * 12, { whole: true })} im Jahr</div></div>
  </section>

  {#if !db.fixedCosts.length}
    <div class="card"><EmptyState icon="repeat" title="Noch keine Fixkosten" text="Trage Miete, Versicherungen, Abos und dein Gehalt ein – oder lass sie beim CSV-Import erkennen.">
      <button class="btn primary" onclick={() => edit(null)}>Ersten Eintrag anlegen</button>
    </EmptyState></div>
  {:else}
    {#each [{ title: 'Ausgaben', list: expenses }, { title: 'Einnahmen', list: incomes }] as group (group.title)}
      {#if group.list.length}
        <section class="card">
          <h2>{group.title}</h2>
          <TableScroll label={group.title}>
            <table class="table">
              <thead><tr><th>Name</th><th class="hide-sm">Intervall</th><th class="r">Betrag</th><th class="r">pro Monat</th></tr></thead>
              <tbody>
                {#each group.list as f (f.id)}
                  <tr class="clickable" class:inactive={!isFixedActive(f, today)} onclick={() => edit(f)}>
                    <td>
                      <button class="link" onclick={(e) => { e.stopPropagation(); edit(f); }}>{f.name}</button>
                      <small class="muted d-block">{categoryName(db, f.categoryId)}{#if f.endDate} · bis {formatDate(f.endDate)}{/if}{#if !isFixedActive(f, today)} · inaktiv{/if}</small>
                    </td>
                    <td class="hide-sm">{intervalLabel(f.interval)}, {dueLabel(f)}</td>
                    <td class="r"><Amount cents={f.direction === 'expense' ? -f.amountCents : f.amountCents} /></td>
                    <td class="r"><Amount cents={f.direction === 'expense' ? -monthlyAmount(f) : monthlyAmount(f)} /></td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </TableScroll>
        </section>
      {/if}
    {/each}
  {/if}
</div>

<FixedEditor bind:open item={editing} {preset} onsaved={onSaved} />

<style>
  .m0 { margin: 0; }
  h2 { display: flex; align-items: center; gap: 8px; }
  .sugg { display: flex; flex-wrap: wrap; gap: var(--s-3); align-items: center; padding: var(--s-3) 0; }
  .tags { gap: 6px; margin-top: 4px; }
  .clickable { cursor: pointer; }
  .clickable:hover { background: var(--surface-2); }
  /* Inaktiv: gedämpft, aber mit ausreichendem Kontrast (keine Transparenz) */
  .inactive td, .inactive .link, .inactive :global(.amount) { color: var(--text-3); }
  .inactive :global(.amount) { text-decoration: line-through; }
  .link { all: unset; cursor: pointer; font-weight: 550; display: inline-flex; align-items: center; min-height: 32px; overflow-wrap: anywhere; }
  .link:focus-visible { outline: 2px solid var(--accent); border-radius: 4px; }
  .d-block { display: block; }
  @media (max-width: 600px) { .hide-sm { display: none; } }
</style>
