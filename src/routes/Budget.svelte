<script lang="ts">
  import type { ChartConfiguration } from 'chart.js';
  import PageHeader from '../components/PageHeader.svelte';
  import InfoTip from '../components/InfoTip.svelte';
  import PageIntro from '../components/PageIntro.svelte';
  import MonthPicker from '../components/MonthPicker.svelte';
  import Amount from '../components/Amount.svelte';
  import Chart, { type ChartTheme } from '../components/Chart.svelte';
  import EmptyState from '../components/EmptyState.svelte';
  import { allTx, db, save } from '../lib/session.svelte';
  import { monthFlows, savingsRate } from '../lib/calc/livingCosts';
  import { categoryTypes, expenseKind, txKind } from '../lib/calc/common';
  import { addMonths, currentMonth, formatMonth, monthOf, type MonthKey } from '../lib/dates';
  import { centsToInput, formatCents, formatPercent, parseAmount } from '../lib/money';
  import { href } from '../lib/router.svelte';

  let month: MonthKey = $state(currentMonth());
  const txs = $derived(allTx());
  const flows = $derived(monthFlows(txs, db.categories, month));
  const prevFlows = $derived(monthFlows(txs, db.categories, addMonths(month, -1)));
  const rate = $derived(savingsRate(flows));
  const prevRate = $derived(savingsRate(prevFlows));

  /** Ausgaben je Kategorie im Monat (positiv). */
  const spent = $derived.by(() => {
    const types = categoryTypes(db.categories);
    const map = new Map<string, number>();
    for (const t of txs) {
      if (monthOf(t.date) !== month) continue;
      const k = txKind(t, types);
      if (k === 'saving' || expenseKind(t, types)) {
        const key = k === 'uncategorized' ? '__none' : t.categoryId!;
        map.set(key, (map.get(key) ?? 0) - t.amount);
      }
    }
    return map;
  });

  const budgetRows = $derived(
    db.categories
      .filter((c) => c.type === 'variable' || c.type === 'fixed')
      .map((c) => ({ c, spent: spent.get(c.id) ?? 0, limit: db.budgets.limits[c.id] ?? null }))
      .filter((r) => r.limit != null || r.spent !== 0)
      .sort((a, b) => (b.limit != null ? 1 : 0) - (a.limit != null ? 1 : 0) || b.spent - a.spent),
  );
  const unbudgeted = $derived(db.categories.filter((c) => (c.type === 'variable' || c.type === 'fixed') && db.budgets.limits[c.id] == null && !spent.get(c.id)));
  let addCat = $state('');

  function setLimit(id: string, text: string) {
    const v = parseAmount(text, 'de');
    if (!text.trim()) delete db.budgets.limits[id];
    else if (v != null && v >= 0) db.budgets.limits[id] = v;
    save('budgets');
  }

  const sankeyBuild = $derived.by(() => {
    const types = categoryTypes(db.categories);
    const name = (id: string) => (id === '__none' ? 'Unkategorisiert' : db.categories.find((c) => c.id === id)?.name ?? '?');
    const color = (id: string) => db.categories.find((c) => c.id === id)?.color;
    return (t: ChartTheme): ChartConfiguration => {
      const data: { from: string; to: string; flow: number }[] = [];
      const labels: Record<string, string> = { in: 'Einnahmen', fixed: 'Fixkosten', variable: 'Variabel', saving: 'Sparen', rest: 'Überschuss', deficit: 'Fehlbetrag' };
      const out = flows.fixed + flows.variable + flows.saving;
      const src = flows.income >= out ? 'in' : 'deficit';
      if (flows.income > 0) {
        for (const k of ['fixed', 'variable', 'saving'] as const) {
          const v = flows[k];
          if (v <= 0) continue;
          if (flows.income >= out) data.push({ from: 'in', to: k, flow: v / 100 });
        }
        if (flows.income > out) data.push({ from: 'in', to: 'rest', flow: (flows.income - out) / 100 });
      }
      if (flows.income < out) {
        // Ausgaben übersteigen Einnahmen: anteilig aus Einnahmen und Fehlbetrag
        for (const k of ['fixed', 'variable', 'saving'] as const) {
          const v = flows[k];
          if (v <= 0) continue;
          const share = flows.income > 0 ? (v * flows.income) / out : 0;
          if (share > 0) data.push({ from: 'in', to: k, flow: share / 100 });
          data.push({ from: 'deficit', to: k, flow: (v - share) / 100 });
        }
      }
      for (const [id, v] of spent) {
        if (v <= 0) continue;
        const k = id === '__none' ? 'variable' : types.get(id);
        if (k !== 'fixed' && k !== 'variable' && k !== 'saving') continue;
        const key = `c:${id}`;
        labels[key] = name(id);
        data.push({ from: k, to: key, flow: v / 100 });
      }
      void src;
      const nodeColor = (key: string) =>
        key === 'in' ? t.positive : key === 'deficit' ? t.negative : key === 'rest' ? t.positive : key === 'fixed' ? t.accentStrong : key === 'variable' ? t.text3 : key === 'saving' ? t.accent : (color(key.slice(2)) ?? t.text3);
      return {
        type: 'sankey',
        data: { datasets: [{
          label: 'Geldfluss', data, labels, size: 'max',
          colorFrom: (c: { dataset: { data: { from: string }[] }; dataIndex: number }) => nodeColor(c.dataset.data[c.dataIndex]!.from),
          colorTo: (c: { dataset: { data: { to: string }[] }; dataIndex: number }) => nodeColor(c.dataset.data[c.dataIndex]!.to),
          colorMode: 'gradient', borderWidth: 0, nodeWidth: 10, color: t.text,
          font: { size: 12 },
        } as never] },
        options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => { const r = ctx.raw as { from: string; to: string; flow: number }; return `${labels[r.from]} → ${labels[r.to]}: ${formatCents(Math.round(r.flow * 100))}`; } } } } },
      };
    };
  });

  const donutBuild = $derived.by(() => {
    const entries = [...spent].filter(([id, v]) => v > 0 && id !== '__none' ? db.categories.find((c) => c.id === id)?.type !== 'saving' : v > 0).sort((a, b) => b[1] - a[1]);
    return (t: ChartTheme): ChartConfiguration<'doughnut'> => ({
      type: 'doughnut',
      data: {
        labels: entries.map(([id]) => (id === '__none' ? 'Unkategorisiert' : db.categories.find((c) => c.id === id)?.name ?? '?')),
        datasets: [{ data: entries.map(([, v]) => v / 100), backgroundColor: entries.map(([id]) => db.categories.find((c) => c.id === id)?.color ?? t.text3), borderColor: t.surface, borderWidth: 2 }],
      },
      options: {
        cutout: '62%',
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true, color: t.text2 } },
          tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${formatCents(Math.round((ctx.raw as number) * 100))}` } },
        },
      },
    });
  });

  const hasData = $derived(flows.income > 0 || flows.fixed + flows.variable + flows.saving > 0);
</script>

<PageHeader title="Budget" eyebrow="Was plane ich?" info="budget" subtitle="Lege fest, wie viel du pro Monat für was ausgeben willst – und sieh, wie viel davon schon weg ist.">
  {#snippet actions()}<MonthPicker bind:month />{/snippet}
</PageHeader>

<PageIntro id="budget" icon="budget" tone="accent" steps={[
  'Oben den Monat wählen – auch vergangene Monate funktionieren.',
  'Bei 3–5 großen Kategorien (z. B. Lebensmittel, Freizeit) ein Limit eintragen.',
  'Im Laufe des Monats zeigen die Balken, wie viel noch übrig ist.',
]}>
  <p>Ein Budget ist ein Plan für dein Geld: Du entscheidest <strong>vorher</strong>, wie viel wofür da ist. Faustregel für den Anfang: Was du im Durchschnitt ausgibst, minus 10 %.</p>
</PageIntro>

<div class="stack">
  <section class="grid cols-3">
    <div class="card green-top"><div class="card-title">Einnahmen</div><div class="kpi"><Amount cents={flows.income} /></div></div>
    <div class="card red-top"><div class="card-title">Ausgaben (fix + variabel)<InfoTip id="variabel" size="sm" /></div><div class="kpi"><Amount cents={-(flows.fixed + flows.variable)} colored={false} /></div>
      <div class="kpi-sub">davon fix <Amount cents={flows.fixed} colored={false} />{#if flows.saving} · gespart <Amount cents={flows.saving} colored={false} />{/if}</div></div>
    <div class="card blue-top"><div class="card-title">Sparquote<InfoTip id="sparquote" size="sm" /></div>
      <div class="kpi">{formatPercent(rate)}</div>
      <div class="kpi-sub">{formatMonth(addMonths(month, -1))}: {formatPercent(prevRate)}</div>
    </div>
  </section>

  <section class="card stack">
    <div class="row between"><h2>Limits je Kategorie<InfoTip id="budget" /></h2></div>
    <p class="muted m0">Trage bei den Kategorien, in denen du viel ausgibst, ein Monatslimit ein. Grün = im Rahmen, Orange = fast aufgebraucht, Rot = überschritten.</p>
    {#if !budgetRows.length}
      <p class="muted">Noch keine Limits oder Ausgaben in diesem Monat.</p>
    {/if}
    <ul class="list">
      {#each budgetRows as r (r.c.id)}
        {@const pct = r.limit ? r.spent / r.limit : r.spent > 0 ? 1 : 0}
        {@const over = r.limit != null && r.spent > r.limit}
        <li class="brow">
          <div class="row between">
            <span class="row name"><span class="dot" style:background={r.c.color}></span>{r.c.name}</span>
            <span class="num">
              <Amount cents={r.spent} colored={false} />
              {#if r.limit != null} <span class="muted">von {formatCents(r.limit, { whole: true })}</span>{/if}
            </span>
          </div>
          {#if r.limit != null}
            <div class="progress" class:over role="progressbar" aria-valuenow={Math.min(100, Math.round(pct * 100))} aria-valuemin={0} aria-valuemax={100} aria-label="{r.c.name}: {r.limit ? formatPercent(pct) : '–'} des Limits"><div style:width="{Math.min(1, Math.max(0, pct)) * 100}%"></div></div>
            <small class:negative={over} class="muted">{over ? `${formatCents(r.spent - r.limit)} über dem Limit` : r.spent === r.limit ? 'Limit ausgeschöpft' : `noch ${formatCents(r.limit - r.spent)} frei`}</small>
          {/if}
          <label class="limit"><span class="sr-only">Limit {r.c.name}</span>
            <input class="num" inputmode="decimal" placeholder="Limit €" value={r.limit != null ? centsToInput(r.limit) : ''} onchange={(e) => setLimit(r.c.id, (e.currentTarget as HTMLInputElement).value)} />
          </label>
        </li>
      {/each}
    </ul>
    {#if unbudgeted.length}
      <div class="row">
        <select bind:value={addCat} aria-label="Kategorie für neues Limit"><option value="">Limit für weitere Kategorie …</option>{#each unbudgeted as c (c.id)}<option value={c.id}>{c.name}</option>{/each}</select>
        <button class="btn" disabled={!addCat} onclick={() => { db.budgets.limits[addCat] = 10000; save('budgets'); addCat = ''; }}>Hinzufügen</button>
      </div>
    {/if}
  </section>

  {#if hasData}
    <section class="grid cols-2">
      <div class="card"><h2>Geldfluss<InfoTip id="geldfluss" /></h2><Chart build={sankeyBuild} height={360} label="Sankey-Diagramm: Einnahmen zu Kategorie-Typen zu Kategorien für {formatMonth(month)}" /></div>
      <div class="card"><h2>Ausgaben nach Kategorie</h2><Chart build={donutBuild} height={360} label="Ausgaben nach Kategorie für {formatMonth(month)}" /></div>
    </section>
  {:else}
    <div class="card"><EmptyState icon="budget" title="Keine Buchungen in {formatMonth(month)}" text="Importiere Buchungen, um Geldfluss und Ausgabenverteilung zu sehen."><a class="btn primary" href={href('/import')}>CSV importieren</a></EmptyState></div>
  {/if}
</div>

<style>
  .brow { display: grid; gap: 6px; padding: var(--s-3) 0; grid-template-columns: 1fr; }
  @media (min-width: 768px) { .brow { grid-template-columns: 1fr 140px; column-gap: var(--s-4); } .brow > :not(.limit) { grid-column: 1; } .limit { grid-column: 2; grid-row: 1 / span 3; align-self: center; } }
  .name { gap: 8px; font-weight: 550; }
</style>
