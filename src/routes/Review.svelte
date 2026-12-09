<script lang="ts">
  import { untrack } from 'svelte';
  import type { ChartConfiguration } from 'chart.js';
  import PageHeader from '../components/PageHeader.svelte';
  import PageIntro from '../components/PageIntro.svelte';
  import InfoTip from '../components/InfoTip.svelte';
  import MonthPicker from '../components/MonthPicker.svelte';
  import Amount from '../components/Amount.svelte';
  import Icon from '../components/Icon.svelte';
  import EmptyState from '../components/EmptyState.svelte';
  import Chart, { type ChartTheme } from '../components/Chart.svelte';
  import { allTx, db } from '../lib/session.svelte';
  import { defaultReviewMonth, monthReview, monthsWithData, notableChanges, rateLevel, yearReview } from '../lib/calc/review';
  import { currentMonth, formatDate, formatMonth, monthName, type MonthKey } from '../lib/dates';
  import { formatCents, formatPercent } from '../lib/money';
  import { categoryById } from '../lib/lookup';
  import { euroTickCompact } from '../lib/chartUtil';
  import { href, route } from '../lib/router.svelte';

  const txs = $derived(allTx());
  const cm = currentMonth();
  const available = $derived(monthsWithData(txs));

  let view = $state<'month' | 'year'>(route.query.get('view') === 'year' ? 'year' : 'month');
  let month: MonthKey = $state(route.query.get('m') ?? defaultReviewMonth(allTx(), cm));
  let year = $state(Number((route.query.get('m') ?? defaultReviewMonth(allTx(), cm)).slice(0, 4)));

  // Auf Link-Änderungen reagieren (z. B. #/review?m=2026-10 oder ?view=year bei schon geöffneter Seite)
  $effect(() => {
    const q = route.query;
    const v = q.get('view');
    const m = q.get('m');
    untrack(() => {
      if (m && /^\d{4}-\d{2}$/.test(m)) { month = m; year = Number(m.slice(0, 4)); }
      if (v === 'year') view = 'year'; else if (m) view = 'month';
    });
  });

  const r = $derived(monthReview(txs, db.categories, month));
  const notable = $derived(notableChanges(r));
  const y = $derived(yearReview(txs, db.categories, year));
  const running = $derived(month === cm);
  const level = $derived(rateLevel(r.rate));
  const hasMonth = $derived(r.txCount > 0);

  const eur = (c: number) => formatCents(c, { whole: true });
  const catName = (id: string | null) => categoryById(db, id)?.name ?? 'Ohne Kategorie';
  const catColor = (id: string | null) => categoryById(db, id)?.color ?? '#94A3B8';

  function openMonth(m: MonthKey) { month = m; view = 'month'; }

  /** Anteile für den „Wohin ging dein Geld?“-Balken (Basis: Einnahmen bzw. Ausgaben, falls größer) */
  const bar = $derived.by(() => {
    const f = r.flows;
    const out = f.fixed + f.variable + f.saving;
    const base = Math.max(f.income, out, 1);
    const parts = [
      { key: 'fixed', label: 'Fixkosten', value: f.fixed, cls: 'fixed', info: 'fixkosten' },
      { key: 'variable', label: 'Alltag & Freizeit', value: f.variable, cls: 'variable', info: 'variabel' },
      { key: 'saving', label: 'Gespart / angelegt', value: f.saving, cls: 'saving', info: 'sparplan' },
      { key: 'rest', label: f.income >= out ? 'Übrig geblieben' : 'Fehlbetrag', value: Math.abs(f.income - out), cls: f.income >= out ? 'rest' : 'deficit', info: 'uebrig' },
    ].filter((p) => p.value > 0);
    return parts.map((p) => ({ ...p, pct: p.value / base }));
  });

  const expenseCats = $derived(r.byCategory.filter((c) => c.amount > 0));
  const maxCat = $derived(Math.max(1, ...expenseCats.map((c) => c.amount)));

  const donutBuild = $derived.by(() => {
    const list = expenseCats.slice(0, 10);
    const rest = expenseCats.slice(10).reduce((s, c) => s + c.amount, 0);
    return (t: ChartTheme): ChartConfiguration<'doughnut'> => ({
      type: 'doughnut',
      data: {
        labels: [...list.map((c) => catName(c.categoryId)), ...(rest ? ['Weitere'] : [])],
        datasets: [{ data: [...list.map((c) => c.amount), ...(rest ? [rest] : [])], backgroundColor: [...list.map((c) => catColor(c.categoryId)), ...(rest ? [t.text3] : [])], borderColor: t.surface, borderWidth: 3, hoverOffset: 6 }],
      },
      options: {
        cutout: '64%',
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${formatCents(ctx.raw as number)}` } } },
      },
    });
  });

  const yearBuild = $derived.by(() => {
    const months = y.months;
    return (t: ChartTheme): ChartConfiguration => ({
      type: 'bar',
      data: {
        labels: months.map((m) => monthName(Number(m.month.slice(5, 7))).slice(0, 3)),
        datasets: [
          { type: 'bar', label: 'Einnahmen', data: months.map((m) => (m.hasData ? m.income : null)), backgroundColor: t.positive, borderRadius: 6, order: 2 },
          { type: 'bar', label: 'Ausgaben', data: months.map((m) => (m.hasData ? m.expenses : null)), backgroundColor: t.negative, borderRadius: 6, order: 2 },
          { type: 'line', label: 'Übrig', data: months.map((m) => (m.hasData ? m.notSpent : null)), borderColor: t.accentStrong, backgroundColor: t.accentStrong, pointRadius: 4, tension: 0.3, order: 1, spanGaps: true },
        ],
      } as never,
      options: {
        onClick: (_e: unknown, els: { index: number }[]) => { const i = els[0]?.index; if (i != null && months[i]?.hasData) openMonth(months[i]!.month); },
        onHover: (e: { native?: { target?: EventTarget | null } }, els: unknown[]) => { const el = e.native?.target as HTMLElement | undefined; if (el) el.style.cursor = els.length ? 'pointer' : 'default'; },
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, color: t.text2 } }, tooltip: { callbacks: { label: (c: { dataset: { label?: string }; raw: unknown }) => `${c.dataset.label}: ${formatCents(c.raw as number)}` } } },
        scales: { y: { ticks: { callback: euroTickCompact }, grid: { color: t.border } }, x: { grid: { display: false } } },
      } as never,
    });
  });

  const levelText = { good: 'Gut', warn: 'Knapp', bad: 'Minus' } as const;
  const avgYearRate = $derived(y.rate);
</script>

<PageHeader title={view === 'month' ? 'Monatsrückblick' : `Jahresrückblick ${year}`} eyebrow="Was ist passiert?" info="sparquote" subtitle="Wie lief es mit deinem Geld? Vergangene Monate in Ruhe ansehen und verstehen.">
  {#snippet actions()}
    <div class="segmented" role="group" aria-label="Ansicht">
      <button aria-pressed={view === 'month'} onclick={() => (view = 'month')}>Monat</button>
      <button aria-pressed={view === 'year'} onclick={() => { view = 'year'; year = Number(month.slice(0, 4)); }}>Jahr</button>
    </div>
    {#if view === 'month'}
      <MonthPicker bind:month max={cm} />
    {:else}
      <div class="mp" role="group" aria-label="Jahr wählen">
        <button class="btn ghost icon" aria-label="Vorheriges Jahr" onclick={() => (year -= 1)}><Icon name="chevron-left" /></button>
        <span class="label">{year}</span>
        <button class="btn ghost icon" aria-label="Nächstes Jahr" disabled={year >= Number(cm.slice(0, 4))} onclick={() => (year += 1)}><Icon name="chevron-right" /></button>
      </div>
    {/if}
  {/snippet}
</PageHeader>

<PageIntro id="review" icon="dashboard" tone="blue" steps={[
  'Oben einen Monat wählen – mit den Pfeilen blätterst du durch die Vergangenheit.',
  'Der farbige Kasten sagt dir in einem Satz, wie der Monat lief.',
  'Darunter: wohin das Geld ging und was anders war als sonst.',
]}>
  <p>Deine importierten Kontoauszüge zeigen, was <strong>bereits passiert</strong> ist. Hier wertest du sie aus: Wie viel kam rein, wie viel ging raus, wofür – und war das mehr oder weniger als üblich? Mit „Jahr“ siehst du alle Monate im Vergleich.</p>
</PageIntro>

{#if !txs.length}
  <div class="card"><EmptyState icon="upload" title="Noch keine Buchungen" text="Importiere einen Kontoauszug (CSV) deiner Bank. Danach siehst du hier für jeden Monat, wie viel reinkam, wie viel rausging und wofür.">
    <a class="btn primary" href={href('/import')}>Kontoauszug importieren</a>
  </EmptyState></div>
{:else if view === 'month'}
  {#if !hasMonth}
    <div class="card stack">
      <EmptyState icon="list" title="Für {formatMonth(month)} gibt es keine Buchungen" text="Wähle einen anderen Monat oder importiere den passenden Kontoauszug.">
        <a class="btn primary" href={href('/import')}>Kontoauszug importieren</a>
      </EmptyState>
      <div class="chips"><span class="muted">Monate mit Daten:</span>
        {#each available.slice(-12).reverse() as m (m)}<button class="chip-btn" onclick={() => (month = m)}>{formatMonth(m, true)}</button>{/each}
      </div>
    </div>
  {:else}
    <div class="stack">
      {#if running}<div class="notice info">{formatMonth(month)} läuft noch – die Zahlen zeigen den Stand bis heute. Für einen vollständigen Rückblick wähle einen abgeschlossenen Monat.</div>{/if}

      <!-- Kernaussage -->
      <section class="hero summary" data-level={r.notSpent >= 0 ? 'good' : 'bad'}>
        <div class="sentence">
          {#if r.flows.income > 0}
            Im <strong>{formatMonth(month)}</strong> hast du <strong class="positive">{eur(r.flows.income)}</strong> eingenommen und <strong class="negative">{eur(r.expenses)}</strong> zum Leben ausgegeben.
            {#if r.notSpent >= 0}
              Übrig geblieben sind <strong class="big-inline positive">{eur(r.notSpent)}</strong>.
              {#if r.rate != null}Das entspricht einer Sparquote von <strong>{formatPercent(r.rate)}</strong>.{/if}
            {:else}
              Du hast <strong class="big-inline negative">{eur(-r.notSpent)}</strong> mehr ausgegeben als eingenommen.
            {/if}
          {:else}
            Im <strong>{formatMonth(month)}</strong> gab es keine Einnahmen auf deinen Konten, aber <strong class="negative">{eur(r.expenses)}</strong> Ausgaben.
          {/if}
        </div>
        <div class="stats">
          <div class="stat in"><span class="tile-ic green"><Icon name="arrow-down" size={20} /></span><div><small>Einnahmen</small><strong>{eur(r.flows.income)}</strong></div></div>
          <div class="stat out"><span class="tile-ic red"><Icon name="arrow-up" size={20} /></span><div><small>Ausgaben<InfoTip id="lebenshaltung" size="sm" /></small><strong>{eur(r.expenses)}</strong></div></div>
          <div class="stat save"><span class="tile-ic teal"><Icon name="piggy" size={20} /></span><div><small>Gespart / angelegt</small><strong>{eur(r.flows.saving)}</strong></div></div>
          <div class="stat rate">
            <span class="tile-ic blue"><Icon name="sparkle" size={20} /></span>
            <div><small>Sparquote<InfoTip id="sparquote" size="sm" /></small><strong>{formatPercent(r.rate)}</strong>
              {#if level}<span class="badge {level}">{levelText[level]}</span>{/if}
            </div>
          </div>
        </div>
      </section>

      <!-- Wohin ging das Geld -->
      <section class="card stack">
        <h2 class="m0">Wohin ging dein Geld?<InfoTip id="geldfluss" /></h2>
        <p class="muted m0">Jeder Balkenabschnitt ist ein Teil deiner Einnahmen. Je größer „Übrig geblieben“, desto besser.</p>
        <div class="flowbar" role="img" aria-label="Aufteilung der Einnahmen">
          {#each bar as p (p.key)}
            <div class="seg {p.cls}" style:width="{Math.max(p.pct * 100, 2)}%" title="{p.label}: {formatCents(p.value)}">
              {#if p.pct > 0.12}<span>{Math.round(p.pct * 100)} %</span>{/if}
            </div>
          {/each}
        </div>
        <ul class="legend">
          {#each bar as p (p.key)}
            <li><span class="sw {p.cls}"></span><span class="grow">{p.label}<InfoTip id={p.info} size="sm" /></span><strong class="num">{eur(p.value)}</strong></li>
          {/each}
        </ul>
      </section>

      <div class="grid cols-2">
        <!-- Kategorien -->
        <section class="card stack">
          <h2 class="m0">Ausgaben nach Kategorie<InfoTip id="kategorie" /></h2>
          {#if expenseCats.length}
            <div class="donut-wrap">
              <Chart build={donutBuild} height={220} label="Ausgaben nach Kategorie im {formatMonth(month)}" />
              <div class="donut-center"><small>Ausgaben</small><strong>{eur(r.expenses)}</strong></div>
            </div>
            <ul class="cats">
              {#each expenseCats.slice(0, 8) as c (c.categoryId)}
                <li>
                  <div class="row between nowrap">
                    <span class="name"><span class="dot" style:background={catColor(c.categoryId)}></span>{catName(c.categoryId)}</span>
                    <strong class="num">{eur(c.amount)}</strong>
                  </div>
                  <div class="catbar"><div style:width="{(c.amount / maxCat) * 100}%" style:background={catColor(c.categoryId)}></div></div>
                  {#if c.diff != null && c.avg != null && Math.abs(c.diff) >= 1000}
                    <small class={c.diff > 0 ? 'negative' : 'positive'}>{c.diff > 0 ? '▲' : '▼'} {eur(Math.abs(c.diff))} {c.diff > 0 ? 'mehr' : 'weniger'} als üblich (Ø {eur(c.avg)})</small>
                  {:else if c.avg != null}
                    <small class="muted">etwa wie üblich (Ø {eur(c.avg)})</small>
                  {/if}
                </li>
              {/each}
            </ul>
            {#if expenseCats.length > 8}<a class="btn ghost small self-start" href={href(`/transactions?m=${month}`)}>Alle {expenseCats.length} Kategorien in den Buchungen</a>{/if}
          {:else}
            <p class="muted">Keine Ausgaben in diesem Monat.</p>
          {/if}
        </section>

        <div class="stack">
          <!-- Auffälligkeiten -->
          <section class="card stack">
            <h2 class="m0">Was war anders als sonst?</h2>
            {#if !r.compareMonths.length}
              <p class="muted m0">Für einen Vergleich braucht die App Buchungen aus den Monaten davor. Importiere ältere Kontoauszüge, dann erscheinen hier Auffälligkeiten.</p>
            {:else}
              <p class="muted m0">Verglichen mit dem Durchschnitt der {r.compareMonths.length} Monate davor.</p>
              <div class="cmp">
                <div><small>Einnahmen</small><strong>{eur(r.flows.income)}</strong>{#if r.avgIncome != null}<span class="delta" class:up={r.flows.income >= r.avgIncome} class:down={r.flows.income < r.avgIncome}>{r.flows.income >= r.avgIncome ? '+' : '−'}{eur(Math.abs(r.flows.income - r.avgIncome))}</span>{/if}</div>
                <div><small>Ausgaben</small><strong>{eur(r.expenses)}</strong>{#if r.avgExpenses != null}<span class="delta" class:up={r.expenses <= r.avgExpenses} class:down={r.expenses > r.avgExpenses}>{r.expenses >= r.avgExpenses ? '+' : '−'}{eur(Math.abs(r.expenses - r.avgExpenses))}</span>{/if}</div>
                <div><small>Sparquote</small><strong>{formatPercent(r.rate)}</strong>{#if r.avgRate != null}<span class="muted ds">Ø {formatPercent(r.avgRate)}</span>{/if}</div>
              </div>
              {#if notable.up.length || notable.down.length}
                <ul class="notable">
                  {#each notable.up as c (c.categoryId)}
                    <li class="up"><Icon name="arrow-up" size={16} /><span><strong>{catName(c.categoryId)}</strong>: {eur(c.diff!)} mehr als üblich</span></li>
                  {/each}
                  {#each notable.down as c (c.categoryId)}
                    <li class="down"><Icon name="arrow-down" size={16} /><span><strong>{catName(c.categoryId)}</strong>: {eur(-c.diff!)} weniger als üblich</span></li>
                  {/each}
                </ul>
              {:else}
                <div class="notice good">Keine großen Ausreißer – deine Ausgaben lagen überall etwa im üblichen Rahmen.</div>
              {/if}
            {/if}
          </section>

          <!-- Größte Ausgaben -->
          <section class="card stack">
            <h2 class="m0">Größte Einzelausgaben</h2>
            <ul class="list top">
              {#each r.topExpenses as t (t.id)}
                <li class="row between nowrap">
                  <span class="dot" style:background={catColor(t.categoryId)}></span>
                  <span class="grow"><span class="d-block lbl">{t.label || catName(t.categoryId)}</span><small class="muted">{formatDate(t.date, false)} · {catName(t.categoryId)}</small></span>
                  <Amount cents={t.amount} />
                </li>
              {/each}
            </ul>
          </section>

          {#if r.uncategorized}
            <div class="notice warn">
              <strong>{r.uncategorized} {r.uncategorized === 1 ? 'Buchung' : 'Buchungen'} ohne Kategorie.</strong> Sie zählen als „Alltag“. Ordne sie zu, dann wird der Rückblick genauer.
              <a href={href(`/transactions?m=${month}&c=__none`)}>Jetzt zuordnen</a>
            </div>
          {/if}
        </div>
      </div>

      <div class="row">
        <a class="btn" href={href(`/transactions?m=${month}`)}><Icon name="list" size={18} /> Alle {r.txCount} Buchungen im {formatMonth(month)}</a>
        <button class="btn ghost" onclick={() => { view = 'year'; year = Number(month.slice(0, 4)); }}><Icon name="dashboard" size={18} /> Ganzes Jahr ansehen</button>
      </div>
    </div>
  {/if}
{:else}
  <!-- Jahresansicht -->
  <div class="stack">
    {#if !y.monthsWithData}
      <div class="card"><EmptyState icon="list" title="Keine Buchungen in {year}" text="Wähle ein anderes Jahr oder importiere Kontoauszüge aus diesem Jahr." /></div>
    {:else}
      <section class="grid cols-4 kpis">
        <div class="card green-top"><div class="card-title">Einnahmen {year}</div><div class="kpi sm">{eur(y.income)}</div><div class="kpi-sub">Ø {eur(Math.round(y.income / y.monthsWithData))} / Monat</div></div>
        <div class="card red-top"><div class="card-title">Ausgaben {year}</div><div class="kpi sm">{eur(y.expenses)}</div><div class="kpi-sub">Ø {eur(Math.round(y.expenses / y.monthsWithData))} / Monat</div></div>
        <div class="card accent-top"><div class="card-title">Nicht verbraucht<InfoTip id="uebrig" size="sm" /></div><div class="kpi sm" class:negative={y.notSpent < 0}>{eur(y.notSpent)}</div><div class="kpi-sub">davon gezielt gespart {eur(y.saving)}</div></div>
        <div class="card blue-top"><div class="card-title">Sparquote im Jahr<InfoTip id="sparquote" size="sm" /></div><div class="kpi sm">{formatPercent(avgYearRate)}</div>{#if rateLevel(avgYearRate)}<span class="badge {rateLevel(avgYearRate)}">{levelText[rateLevel(avgYearRate)!]}</span>{/if}</div>
      </section>

      <section class="card stack">
        <h2 class="m0">Monat für Monat</h2>
        <p class="muted m0">Grün = Einnahmen, Rot = Ausgaben, Linie = was übrig blieb. <strong>Tippe auf einen Monat</strong>, um ihn im Detail zu sehen.</p>
        <Chart build={yearBuild} height={300} label="Einnahmen und Ausgaben je Monat {year}" />
      </section>

      <div class="grid cols-2">
        <section class="card stack">
          <h2 class="m0">Übersicht je Monat</h2>
          <ul class="list months">
            {#each y.months.filter((m) => m.hasData) as m (m.month)}
              <li>
                <button class="mrow" onclick={() => openMonth(m.month)}>
                  <span class="mname">{monthName(Number(m.month.slice(5, 7)))}</span>
                  <span class="mbar"><span class="pos" style:width="{Math.min(100, Math.max(0, m.rate ?? 0) * 100 * 2)}%"></span></span>
                  <strong class="num" class:negative={m.notSpent < 0} class:positive={m.notSpent > 0}>{formatCents(m.notSpent, { whole: true, signed: true })}</strong>
                  {#if y.best?.month === m.month && y.monthsWithData > 1}<span class="badge good plain">Bester</span>{/if}
                  {#if y.worst?.month === m.month && y.monthsWithData > 1 && y.worst?.month !== y.best?.month}<span class="badge bad plain">Schwächster</span>{/if}
                  <Icon name="chevron-right" size={16} />
                </button>
              </li>
            {/each}
          </ul>
        </section>
        <section class="card stack">
          <h2 class="m0">Größte Ausgabenblöcke {year}</h2>
          <ul class="cats">
            {#each y.byCategory.slice(0, 8) as c (c.categoryId)}
              <li>
                <div class="row between nowrap"><span class="name"><span class="dot" style:background={catColor(c.categoryId)}></span>{catName(c.categoryId)}</span><strong class="num">{eur(c.amount)}</strong></div>
                <div class="catbar"><div style:width="{(c.amount / Math.max(1, y.byCategory[0]?.amount ?? 1)) * 100}%" style:background={catColor(c.categoryId)}></div></div>
                <small class="muted">Ø {eur(Math.round(c.amount / y.monthsWithData))} pro Monat</small>
              </li>
            {/each}
          </ul>
        </section>
      </div>
    {/if}
  </div>
{/if}

<style>
  .mp { display: inline-flex; align-items: center; gap: var(--s-1); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-control); }
  .mp .label { min-width: 4em; text-align: center; font-weight: 650; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; justify-content: center; }
  .chip-btn { border: 1px solid var(--border); background: var(--surface-2); border-radius: 999px; padding: 4px 12px; cursor: pointer; font-weight: 550; }
  .chip-btn:hover { border-color: var(--accent); }

  .summary { display: flex; flex-direction: column; gap: var(--s-5); border-left: 6px solid var(--positive); }
  .summary[data-level='bad'] { border-left-color: var(--negative); }
  .sentence { font-size: clamp(1.05rem, 2.6vw, 1.3rem); line-height: 1.55; max-width: 60ch; }
  .big-inline { font-size: 1.15em; }
  .stats { display: grid; gap: var(--s-3); grid-template-columns: repeat(2, minmax(0, 1fr)); }
  @media (min-width: 1000px) { .stats { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
  .stat { display: flex; gap: var(--s-3); align-items: center; background: var(--surface); border-radius: 14px; padding: var(--s-3); border: 1px solid var(--border); min-width: 0; }
  .stat small { display: flex; align-items: center; color: var(--text-2); font-size: 0.8rem; }
  .stat strong { font-size: 1.25rem; font-variant-numeric: tabular-nums; display: block; }
  .stat .badge { margin-top: 2px; }
  @media (max-width: 480px) { .stat .tile-ic { display: none; } }

  .flowbar { display: flex; height: 44px; border-radius: 12px; overflow: hidden; gap: 3px; background: var(--surface-2); }
  .seg { display: grid; place-items: center; color: #fff; font-weight: 700; font-size: 0.85rem; min-width: 6px; transition: width var(--duration); }
  .fixed { background: #F59E0B; }
  .variable { background: #3B82F6; }
  .saving { background: #0D9488; }
  .rest { background: var(--positive); }
  .deficit { background: var(--negative); background-image: repeating-linear-gradient(45deg, transparent 0 6px, rgba(255,255,255,.25) 6px 12px); }
  .legend { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px 24px; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
  .legend li { display: flex; align-items: center; gap: 10px; }
  .legend .grow { display: flex; align-items: center; }
  .sw { width: 14px; height: 14px; border-radius: 4px; flex: none; }

  .donut-wrap { position: relative; }
  .donut-center { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; pointer-events: none; }
  .donut-center small { color: var(--text-2); }
  .donut-center strong { font-size: 1.3rem; font-variant-numeric: tabular-nums; }
  .cats { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s-3); }
  .cats .name { display: flex; align-items: center; gap: 8px; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .nowrap { flex-wrap: nowrap; }
  .catbar { height: 8px; border-radius: 999px; background: var(--surface-2); overflow: hidden; margin: 4px 0 2px; }
  .catbar > div { height: 100%; border-radius: 999px; }
  .self-start { align-self: flex-start; }

  .cmp { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--s-2); }
  .cmp > div { background: var(--surface-2); border-radius: 12px; padding: 10px 12px; display: flex; flex-direction: column; min-width: 0; }
  .cmp small { color: var(--text-2); font-size: 0.78rem; }
  .cmp strong { font-size: 1.05rem; font-variant-numeric: tabular-nums; }
  .delta { font-size: 0.8rem; font-weight: 650; }
  .delta.up { color: var(--positive); }
  .delta.down { color: var(--negative); }
  .ds { font-size: 0.8rem; }
  .notable { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
  .notable li { display: flex; gap: 8px; align-items: center; padding: 8px 12px; border-radius: 10px; }
  .notable li.up { background: var(--negative-soft); }
  .notable li.up :global(svg) { color: var(--negative); }
  .notable li.down { background: var(--positive-soft); }
  .notable li.down :global(svg) { color: var(--positive); }

  .top li { gap: var(--s-3); padding: 8px 0; }
  .top .lbl { font-weight: 550; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .top .grow { min-width: 0; }
  .d-block { display: block; }

  .grid.cols-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  @media (min-width: 1100px) { .grid.cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
  .kpi.sm { font-size: 1.5rem; }
  @media (max-width: 480px) { .kpis { grid-template-columns: minmax(0, 1fr); } }
  .months li { border: 0; }
  .mrow { width: 100%; display: flex; align-items: center; gap: var(--s-3); background: none; border: 0; border-radius: 10px; padding: 8px; cursor: pointer; text-align: left; }
  .mrow:hover { background: var(--surface-2); }
  .mname { width: 6em; font-weight: 550; flex: none; }
  .mrow .badge { font-size: 0.7rem; padding: 2px 7px; }
  @media (max-width: 1300px) { .mrow .mbar { display: none; } .mrow strong { margin-left: auto; } }
  .mbar { flex: 1; height: 8px; background: var(--surface-2); border-radius: 999px; overflow: hidden; min-width: 30px; }
  .mbar .pos { display: block; height: 100%; background: var(--positive); border-radius: 999px; }
</style>
