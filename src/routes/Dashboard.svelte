<script lang="ts">
  import type { ChartConfiguration } from 'chart.js';
  import PageHeader from '../components/PageHeader.svelte';
  import Icon from '../components/Icon.svelte';
  import AssistantCard from '../components/AssistantCard.svelte';
  import InfoTip from '../components/InfoTip.svelte';
  import { defaultReviewMonth, monthReview, rateLevel } from '../lib/calc/review';
  import { categoryTypes, txKind } from '../lib/calc/common';
  import Chart, { type ChartTheme } from '../components/Chart.svelte';
  import { allTx, db, save } from '../lib/session.svelte';
  import { emergencyStatus, livingFor } from '../lib/calc/summary';
  import { monthFlows } from '../lib/calc/livingCosts';
  import { makeSnapshot, netWorth } from '../lib/calc/wealth';
  import { assistantSteps, giroAccounts, monthEnd } from '../lib/views';
  import { market, marketAgeDays } from '../lib/market.svelte';
  import { addMonths, currentMonth, daysInMonth, formatMonth, todayIso } from '../lib/dates';
  import { formatCents, formatPercent } from '../lib/money';
  import { euroTickCompact } from '../lib/chartUtil';
  import { href } from '../lib/router.svelte';

  const today = todayIso();
  const cm = currentMonth();
  const txs = $derived(allTx());
  const living = $derived(livingFor(db, txs, today));
  const em = $derived(emergencyStatus(db, txs, living));
  const nw = $derived(netWorth(db, txs, market.data));
    const steps = $derived(assistantSteps(db, txs, living, em, today));
  const me = $derived(monthEnd(db, txs, living, today));
  const age = $derived(marketAgeDays(market.data, today));
  const empty = $derived(!txs.length && !db.fixedCosts.length && !db.accounts.length);

  // Rückblick auf den letzten abgeschlossenen Monat
  const lastMonth = $derived(defaultReviewMonth(txs, cm));
  const last = $derived(monthReview(txs, db.categories, lastMonth));
  const lastLevel = $derived(rateLevel(last.rate));
  // Dieser Monat bisher
  const thisMonth = $derived(monthFlows(txs, db.categories, cm));
  const spentNow = $derived(thisMonth.variable);
  const pace = $derived(Number(today.slice(8, 10)) / daysInMonth(cm));
  const paceRatio = $derived(living.variableMonthly > 0 ? spentNow / living.variableMonthly : null);
  const paceLevel = $derived(paceRatio == null ? null : paceRatio <= pace + 0.1 ? 'good' : paceRatio <= pace + 0.25 ? 'warn' : 'bad');

  // Ampeln
  const freeLevel = $derived(!living.incomeAvg ? null : living.freeSavings < 0 ? 'bad' : living.freeSavings < living.incomeAvg * 0.1 ? 'warn' : 'good');
  const emLevel = $derived(!em.hasAccounts || em.target <= 0 ? null : em.progress >= 1 ? 'good' : em.progress >= 0.5 ? 'warn' : 'bad');
  const meLevel = $derived(!giroAccounts(db).length ? null : me.endBalance < 0 ? 'bad' : me.endBalance < Math.max(10000, living.living * 0.1) ? 'warn' : 'good');
  const label = { good: 'Gut', warn: 'Ausbaufähig', bad: 'Achtung' } as const;

  // Erste Schritte
  const uncategorizedRecent = $derived.by(() => {
    const types = categoryTypes(db.categories);
    const from = addMonths(cm, -3);
    return txs.filter((t) => t.date.slice(0, 7) >= from && txKind(t, types) === 'uncategorized').length;
  });
  const onboarding = $derived([
    { id: 'account', title: 'Konto anlegen', text: 'Dein Girokonto mit aktuellem Kontostand.', done: db.accounts.length > 0, path: '/wealth/accounts', cta: 'Konto anlegen' },
    { id: 'import', title: 'Kontoauszug importieren', text: 'CSV-Datei deiner Bank – ideal: die letzten 6–12 Monate.', done: txs.length > 0, path: '/import', cta: 'Importieren' },
    { id: 'categorize', title: 'Buchungen einsortieren', text: uncategorizedRecent ? `${uncategorizedRecent} Buchungen ohne Kategorie.` : 'Alle Buchungen haben eine Kategorie.', done: txs.length > 0 && uncategorizedRecent === 0, path: '/transactions?c=__none', cta: 'Einsortieren' },
    { id: 'fixed', title: 'Fixkosten bestätigen', text: db.suggestions.length ? `${db.suggestions.length} erkannte regelmäßige Zahlungen warten.` : 'Miete, Versicherungen, Abos erfassen.', done: db.fixedCosts.length > 0 && !db.suggestions.length, path: '/fixed', cta: 'Prüfen' },
    { id: 'emergency', title: 'Notgroschen-Konto markieren', text: 'Welches Konto ist deine Reserve für Notfälle?', done: em.hasAccounts, path: '/wealth/accounts', cta: 'Festlegen' },
    { id: 'budget', title: 'Budget festlegen', text: 'Limits für deine größten Ausgabenbereiche.', done: Object.keys(db.budgets.limits).length > 0, path: '/budget', cta: 'Budget setzen' },
  ]);
  const doneCount = $derived(onboarding.filter((o) => o.done).length);
  function readHidden() { try { return localStorage.getItem('gh-onboarding-hidden') === '1'; } catch { return false; } }
  let onboardingHidden = $state(readHidden());
  function hideOnboarding(v: boolean) { onboardingHidden = v; try { if (v) localStorage.setItem('gh-onboarding-hidden', '1'); else localStorage.removeItem('gh-onboarding-hidden'); } catch { /* egal */ } }
  const eur = (c: number) => formatCents(c, { whole: true });

  // Nettovermögen-Schnappschuss beim ersten Öffnen eines Monats
  $effect(() => {
    if (!market.loaded) return;
    if ((db.accounts.length || db.holdings.length) && !db.balances.snapshots.some((s) => s.month === cm)) {
      db.balances.snapshots.push(makeSnapshot(db, $state.snapshot(txs), market.data, cm));
      save('balances');
    }
  });

  const history = $derived([
    ...db.balances.snapshots.filter((s) => s.month !== cm).sort((a, b) => (a.month < b.month ? -1 : 1)).slice(-11).map((s) => ({ m: s.month, v: s.netWorthCents })),
    { m: cm, v: nw.netWorth },
  ]);

  const sparkBuild = $derived((t: ChartTheme): ChartConfiguration<'line'> => ({
    type: 'line',
    data: { labels: history.map((h) => formatMonth(h.m, true)), datasets: [{ data: history.map((h) => h.v), borderColor: t.accentStrong, backgroundColor: t.accent + '26', fill: true, tension: 0.3, pointRadius: history.length < 3 ? 3 : 0 }] },
    options: {
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => formatCents(c.raw as number) } } },
      scales: { x: { display: false }, y: { display: false, ticks: { callback: euroTickCompact } } },
    },
  }));
</script>

<PageHeader title="Hallo!" eyebrow="Start" subtitle="Dein Geld auf einen Blick – {formatMonth(cm)}" />

{#if empty}
  <section class="hero welcome stack">
    <div class="row nowrap"><span class="tile-ic"><Icon name="sparkle" size={24} /></span><h2 class="m0">Willkommen bei Geldhelfer</h2></div>
    <p class="m0 lead">Geldhelfer zeigt dir, <strong>wohin dein Geld fließt</strong>, was am Monatsende übrig bleibt und wie du Schritt für Schritt Rücklagen aufbaust. Du brauchst dafür kein Vorwissen – überall, wo du ein <InfoTip id="uebrig" size="sm" /> siehst, bekommst du eine einfache Erklärung.</p>
    <ol class="welcome-steps">
      <li><span class="n">1</span><div><strong>Konto anlegen</strong><small>z. B. dein Girokonto</small></div></li>
      <li><span class="n">2</span><div><strong>Kontoauszug importieren</strong><small>CSV-Datei aus dem Online-Banking</small></div></li>
      <li><span class="n">3</span><div><strong>Rückblick ansehen</strong><small>Was kam rein, was ging raus?</small></div></li>
    </ol>
    <div class="row">
      <a class="btn primary" href={href('/wealth/accounts')}>Los geht’s: Konto anlegen</a>
      <a class="btn" href={href('/knowledge')}>Erst mal Grundlagen lesen</a>
    </div>
    <small class="muted">Alles wird auf diesem Gerät verschlüsselt. Die Bankdatei verlässt nie dein Gerät.</small>
  </section>
{:else}
  <div class="stack">
    {#if age != null && age > 4}
      <div class="notice warn">Die Marktdaten sind {age} Tage alt (Stand {new Date(market.data!.updated).toLocaleDateString('de-DE')}). Depotwerte können abweichen.</div>
    {/if}

    {#if doneCount < onboarding.length && !onboardingHidden}
      <section class="card onboarding">
        <div class="row between nowrap">
          <div>
            <h2 class="m0">Erste Schritte</h2>
            <p class="muted m0">{doneCount} von {onboarding.length} erledigt – danach sind alle Auswertungen aussagekräftig.</p>
          </div>
          <button class="btn ghost small" onclick={() => hideOnboarding(true)}>Ausblenden</button>
        </div>
        <div class="progress lg good" role="progressbar" aria-valuemin={0} aria-valuemax={onboarding.length} aria-valuenow={doneCount} aria-label="Fortschritt erste Schritte"><div style:width="{(doneCount / onboarding.length) * 100}%"></div></div>
        <ol class="ob-list">
          {#each onboarding as o, i (o.id)}
            <li class:done={o.done}>
              <span class="n">{o.done ? '✓' : i + 1}</span>
              <span class="grow"><strong>{o.title}</strong><small class="muted d-block">{o.text}</small></span>
              {#if !o.done}<a class="btn small" class:primary={onboarding.findIndex((x) => !x.done) === i} href={href(o.path)}>{o.cta}</a>{/if}
            </li>
          {/each}
        </ol>
      </section>
    {:else if doneCount < onboarding.length}
      <button class="reopen" onclick={() => hideOnboarding(false)}>Erste Schritte anzeigen ({doneCount}/{onboarding.length})</button>
    {/if}

    {#if last.txCount}
      <a class="hero recap" href={href(`/review?m=${lastMonth}`)} data-level={last.notSpent >= 0 ? 'good' : 'bad'}>
        <div class="row between nowrap">
          <span class="eyebrow">Rückblick {formatMonth(lastMonth)}</span>
          {#if lastLevel}<span class="badge {lastLevel}">Sparquote {formatPercent(last.rate)}</span>{/if}
        </div>
        <p class="sentence m0">
          {#if last.notSpent >= 0}
            Von <strong>{eur(last.flows.income)}</strong> Einnahmen sind <strong class="positive">{eur(last.notSpent)}</strong> übrig geblieben.
          {:else}
            Du hast <strong class="negative">{eur(-last.notSpent)}</strong> mehr ausgegeben als eingenommen.
          {/if}
        </p>
        <div class="mini">
          <div class="mini-bar">
            {#if last.flows.income > 0}
              <span class="b fixed" style:width="{Math.min(100, (last.flows.fixed / Math.max(last.flows.income, last.expenses + last.flows.saving)) * 100)}%"></span>
              <span class="b variable" style:width="{Math.min(100, (last.flows.variable / Math.max(last.flows.income, last.expenses + last.flows.saving)) * 100)}%"></span>
              <span class="b saving" style:width="{Math.min(100, (last.flows.saving / Math.max(last.flows.income, last.expenses + last.flows.saving)) * 100)}%"></span>
            {/if}
          </div>
          <div class="mini-legend"><span><i class="fixed"></i>Fixkosten {eur(last.flows.fixed)}</span><span><i class="variable"></i>Alltag {eur(last.flows.variable)}</span><span><i class="saving"></i>Gespart {eur(last.flows.saving)}</span></div>
        </div>
        <span class="more">Ganzen Rückblick ansehen <Icon name="chevron-right" size={16} /></span>
      </a>
    {/if}

    <h2 class="section-title">Deine wichtigsten Zahlen</h2>
    <p class="section-sub">Die farbigen Punkte zeigen dir sofort: <span class="badge good">Gut</span> <span class="badge warn">Ausbaufähig</span> <span class="badge bad">Achtung</span>. Tippe auf <InfoTip id="uebrig" size="sm" /> für eine Erklärung.</p>

    <div class="grid cols-3">
      <div class="card kpi-card main" data-level={freeLevel}>
        <div class="card-title">Bleibt pro Monat übrig
          <InfoTip id="uebrig" size="sm">
            <p>Ø Einnahmen <strong>{formatCents(living.incomeAvg)}</strong> − Lebenshaltung <strong>{formatCents(living.living)}</strong> = <strong>{formatCents(living.freeSavings)}</strong> pro Monat.</p>
          </InfoTip>
        </div>
        <div class="kpi" class:negative={living.freeSavings < 0}>{formatCents(living.freeSavings, { whole: true })}</div>
        {#if freeLevel}<span class="badge {freeLevel} self-start">{label[freeLevel]}</span>{/if}
        <p class="explain">
          {#if !living.incomeAvg}Sobald Einnahmen importiert sind, siehst du hier, was im Schnitt übrig bleibt.
          {:else if living.freeSavings < 0}Im Schnitt gibst du mehr aus, als reinkommt. Schau im Rückblick, wo du sparen kannst.
          {:else if freeLevel === 'warn'}Es bleibt etwas übrig, aber weniger als 10 % deiner Einnahmen. Ziel: 10–20 %.
          {:else}Prima! Diesen Betrag kannst du für Notgroschen, Sparziele oder einen Sparplan nutzen.{/if}
        </p>
        {#if living.fewData}<small class="warning-text">Erst {living.monthsWithData} {living.monthsWithData === 1 ? 'Monat' : 'Monate'} mit Daten – importiere mehr für genauere Werte.</small>{/if}
      </div>

      <div class="card kpi-card" data-level={emLevel}>
        <div class="card-title">Notgroschen
          <InfoTip id="notgroschen" size="sm">
            <p>Ziel = {db.settings.emergencyFactor} × Lebenshaltung ({formatCents(living.living, { whole: true })}) = <strong>{formatCents(em.target, { whole: true })}</strong>. Aktuell auf deinen Notgroschen-Konten: <strong>{formatCents(em.current, { whole: true })}</strong>.</p>
          </InfoTip>
        </div>
        {#if !em.hasAccounts}
          <p class="explain">Lege fest, welches Konto (meist Tagesgeld) deine Reserve für Notfälle ist – dann siehst du hier deinen Fortschritt.</p>
          <a class="btn small self-start" href={href('/wealth/accounts')}>Konto markieren</a>
        {:else}
          <div class="kpi">{formatCents(em.current, { whole: true })}</div>
          <div class="progress lg {emLevel ?? ''}" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(em.progress * 100)} aria-label="Notgroschen-Fortschritt"><div style:width="{em.progress * 100}%"></div></div>
          <div class="kpi-sub">{formatPercent(em.progress)} von {formatCents(em.target, { whole: true })}</div>
          <p class="explain">
            {#if em.progress >= 1}Dein Notgroschen ist voll. Überschüsse kannst du jetzt für Ziele oder langfristiges Sparen nutzen.
            {:else}Es fehlen noch <strong>{formatCents(Math.max(0, em.target - em.current), { whole: true })}</strong>.{#if living.freeSavings > 0} Bei {formatCents(living.freeSavings, { whole: true })} im Monat bist du in ca. {Math.ceil(Math.max(0, em.target - em.current) / living.freeSavings)} Monaten am Ziel.{/if}{/if}
          </p>
        {/if}
      </div>

      <div class="card kpi-card" data-level={paceLevel}>
        <div class="card-title">Alltagsausgaben {formatMonth(cm)}<InfoTip id="variabel" size="sm" /></div>
        <div class="kpi">{formatCents(spentNow, { whole: true })}</div>
        {#if paceRatio != null}
          <div class="progress lg {paceLevel ?? ''}" aria-hidden="true"><div style:width="{Math.min(100, paceRatio * 100)}%"></div></div>
          <div class="kpi-sub">bisher ausgegeben von üblicherweise {formatCents(living.variableMonthly, { whole: true })} (ohne Fixkosten) · {Math.round(pace * 100)} % des Monats vorbei</div>
          {#if paceLevel}<span class="badge {paceLevel} self-start">{paceLevel === 'good' ? 'Im Plan' : paceLevel === 'warn' ? 'Etwas schneller als sonst' : 'Deutlich über Plan'}</span>{/if}
        {:else}
          <div class="kpi-sub">bisher in diesem Monat (ohne Fixkosten)</div>
        {/if}
      </div>

      <a class="card kpi-card" href={href('/living')}>
        <div class="card-title">Lebenshaltung pro Monat<InfoTip id="lebenshaltung" size="sm" /></div>
        <div class="kpi">{#if living.living}{formatCents(living.living, { whole: true })}{:else}–{/if}</div>
        {#if living.living}
          <div class="split-bar" aria-hidden="true"><span class="fixed" style:width="{(living.fixedMonthly / living.living) * 100}%"></span><span class="variable"></span></div>
          <div class="split"><span><i class="fixed"></i>Fix {formatCents(living.fixedMonthly, { whole: true })}</span><span><i class="variable"></i>Variabel {formatCents(living.variableMonthly, { whole: true })}</span></div>
        {/if}
        <span class="more">So wird gerechnet <Icon name="chevron-right" size={16} /></span>
      </a>

      <a class="card kpi-card" href={href('/forecast')} data-level={meLevel}>
        <div class="card-title">Kontostand am Monatsende<InfoTip id="monatsende" size="sm" /></div>
        {#if giroAccounts(db).length}
          <div class="kpi" class:negative={me.endBalance < 0}>{formatCents(me.endBalance, { whole: true })}</div>
          {#if meLevel}<span class="badge {meLevel} self-start">{meLevel === 'good' ? 'Reicht' : meLevel === 'warn' ? 'Wird knapp' : 'Minus droht'}</span>{/if}
          <div class="kpi-sub">heute {formatCents(me.startBalance, { whole: true })} · noch erwartet {formatCents(me.pendingIncome + me.pendingExpenses, { whole: true, signed: true })}</div>
        {:else}
          <p class="explain">Lege ein Girokonto mit Kontostand an, dann sagt dir die App, ob das Geld bis Monatsende reicht.</p>
        {/if}
        <span class="more">Prognose <Icon name="chevron-right" size={16} /></span>
      </a>

      <a class="card kpi-card" href={href('/wealth/history')}>
        <div class="card-title">Nettovermögen<InfoTip id="nettovermoegen" size="sm" /></div>
        <div class="kpi">{formatCents(nw.netWorth, { whole: true })}</div>
        <div class="kpi-sub">Besitz {formatCents(nw.assets, { whole: true })}{#if nw.liabilities} · Schulden {formatCents(nw.liabilities, { whole: true })}{/if}</div>
        {#if history.length > 1}<Chart build={sparkBuild} height={60} label="Verlauf des Nettovermögens" />{/if}
        <span class="more">Verlauf <Icon name="chevron-right" size={16} /></span>
      </a>
    </div>

    <h2 class="section-title">Dein Finanz-Fahrplan</h2>
    <p class="section-sub">Eine bewährte Reihenfolge – Schritt für Schritt. Zu jedem Punkt gibt es unter „Mehr erfahren“ eine Erklärung.</p>
    <AssistantCard {steps} />

    <nav class="quick" aria-label="Schnellzugriff">
      <a class="card q" href={href('/import')}><span class="tile-ic blue"><Icon name="upload" /></span><span>Kontoauszug importieren</span></a>
      <a class="card q" href={href('/review')}><span class="tile-ic green"><Icon name="dashboard" /></span><span>Monatsrückblick</span></a>
      <a class="card q" href={href('/budget')}><span class="tile-ic"><Icon name="budget" /></span><span>Budget</span></a>
      <a class="card q" href={href('/knowledge')}><span class="tile-ic violet"><Icon name="book" /></span><span>Wissen</span></a>
    </nav>
  </div>
{/if}

<style>
  .nowrap { flex-wrap: nowrap; }
  .d-block { display: block; }
  .self-start { align-self: flex-start; }
  .lead { font-size: 1.05rem; line-height: 1.6; max-width: 62ch; }
  .welcome-steps { list-style: none; padding: 0; margin: 0; display: grid; gap: var(--s-3); grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); }
  .welcome-steps li { display: flex; gap: var(--s-3); align-items: center; background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: var(--s-3) var(--s-4); }
  .welcome-steps small { display: block; color: var(--text-2); }
  .n { width: 28px; height: 28px; border-radius: 50%; background: var(--accent); color: var(--on-accent); display: grid; place-items: center; font-weight: 750; flex: none; font-size: 0.85rem; }

  .onboarding { display: flex; flex-direction: column; gap: var(--s-3); border: 2px solid var(--accent); }
  .ob-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
  @media (min-width: 1000px) { .ob-list { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .ob-list li { display: flex; align-items: center; gap: var(--s-3); padding: 8px 10px; border-radius: 12px; background: var(--surface-2); }
  .ob-list li .n { background: var(--surface); color: var(--text-2); border: 1px solid var(--border); }
  .ob-list li.done { opacity: 0.7; }
  .ob-list li.done .n { background: var(--positive); color: #fff; border-color: var(--positive); }
  .ob-list li.done strong { text-decoration: line-through; text-decoration-color: var(--text-3); }
  .reopen { align-self: flex-start; background: none; border: 0; color: var(--info); font-weight: 550; cursor: pointer; padding: 0; }

  .recap { display: flex; flex-direction: column; gap: var(--s-3); text-decoration: none; color: inherit; border-left: 6px solid var(--positive); transition: transform var(--duration); }
  .recap[data-level='bad'] { border-left-color: var(--negative); }
  .recap:hover { transform: translateY(-1px); }
  .eyebrow { font-size: 0.78rem; font-weight: 750; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-2); }
  .sentence { font-size: clamp(1.15rem, 3vw, 1.5rem); line-height: 1.4; font-weight: 500; }
  .mini-bar { display: flex; height: 14px; border-radius: 999px; overflow: hidden; background: var(--positive); gap: 2px; }
  .mini-bar .b { display: block; height: 100%; }
  .fixed { background: #F59E0B; }
  .variable { background: #3B82F6; }
  .saving { background: #0D9488; }
  .mini-legend, .split { display: flex; gap: var(--s-4); flex-wrap: wrap; color: var(--text-2); font-size: 0.85rem; margin-top: 6px; }
  .mini-legend i, .split i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; }

  .kpi-card { display: flex; flex-direction: column; gap: var(--s-2); text-decoration: none; border-top: 4px solid var(--border); }
  .kpi-card[data-level='good'] { border-top-color: var(--positive); }
  .kpi-card[data-level='warn'] { border-top-color: var(--warning); }
  .kpi-card[data-level='bad'] { border-top-color: var(--negative); }
  .card-title { display: flex; align-items: center; }
  .explain { margin: 0; color: var(--text-2); font-size: 0.9rem; line-height: 1.5; }
  .split-bar { display: flex; height: 10px; border-radius: 999px; overflow: hidden; background: #3B82F6; }
  .split-bar .fixed { display: block; height: 100%; }
  .more { display: inline-flex; align-items: center; gap: 2px; color: var(--text-2); font-size: 0.85rem; margin-top: auto; min-height: 28px; align-self: flex-start; }

  .quick { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s-3); margin-top: var(--s-2); }
  @media (min-width: 900px) { .quick { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
  .q { display: flex; align-items: center; gap: var(--s-3); padding: var(--s-3) var(--s-4); font-weight: 600; min-width: 0; }
  .q span:last-child { min-width: 0; overflow-wrap: anywhere; hyphens: auto; line-height: 1.3; }
</style>
