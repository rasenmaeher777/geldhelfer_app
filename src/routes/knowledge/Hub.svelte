<script lang="ts">
  import type { ChartConfiguration } from 'chart.js';
  import Icon from '../../components/Icon.svelte';
  import InfoTip from '../../components/InfoTip.svelte';
  import Chart, { type ChartTheme } from '../../components/Chart.svelte';
  import { allTx, db } from '../../lib/session.svelte';
  import { emergencyStatus, livingFor } from '../../lib/calc/summary';
  import { assistantSteps } from '../../lib/views';
  import { firstOpen } from '../../lib/calc/assistant';
  import { PRODUCTS, PYRAMID, type Product } from '../../lib/knowledge/products';
  import { GLOSSARY } from '../../lib/knowledge/glossary';
  import { ARTICLES, CHECK_HINT, STAND, articleText } from '../../lib/knowledge/articles';
  import { formatCents, formatPercent } from '../../lib/money';
  import { euroTickCompact } from '../../lib/chartUtil';
  import { todayIso } from '../../lib/dates';
  import { href } from '../../lib/router.svelte';

  const today = todayIso();
  const txs = $derived(allTx());
  const living = $derived(livingFor(db, txs, today));
  const em = $derived(emergencyStatus(db, txs, living));
  const steps = $derived(assistantSteps(db, txs, living, em, today));
  const hasData = $derived(txs.length > 0 || db.accounts.length > 0);

  /** Auf welcher Stufe der Pyramide steht der Nutzer gerade? */
  const myLevel = $derived.by(() => {
    if (!hasData || living.living <= 0) return 1;
    if (living.freeSavings < 0) return 1;
    const next = firstOpen(steps);
    if (!next) return 5;
    return ({ debt: 2, emergency: 2, midterm: 3, employer: 4, etf: 4, allowance: 4 } as const)[next.id] ?? 2;
  });
  let openLevel = $state<number | null>(null);
  const shownLevel = $derived(openLevel ?? myLevel);
  const levelInfo = $derived(PYRAMID.find((p) => p.level === shownLevel)!);

  // 50/30/20
  const eurInput = (c: number) => String(Math.round(c / 100));
  let income = $state(eurInput(livingFor(db, allTx(), todayIso()).incomeAvg || 250000));
  const incomeCents = $derived(Math.max(0, Math.round(Number(income.replace(/\./g, '').replace(',', '.')) * 100) || 0));
  const mine = $derived.by(() => {
    if (living.incomeAvg <= 0 || living.living <= 0) return null;
    const inc = living.incomeAvg;
    const fixed = Math.min(1, living.fixedMonthly / inc);
    const variable = Math.min(1 - fixed, living.variableMonthly / inc);
    return { fixed, variable, rest: Math.max(0, 1 - fixed - variable) };
  });

  // Notgroschen
  let emMonths = $state(3);
  const monthly = $derived(living.living > 0 ? living.living : 180000);

  // Zinseszins
  let rate = $state(5);
  let years = $state(20);
  let perMonth = $state(100);
  const series = $derived.by(() => {
    const r = rate / 100 / 12;
    const out: { year: number; paid: number; value: number }[] = [];
    let value = 0;
    for (let m = 1; m <= years * 12; m++) {
      value = value * (1 + r) + perMonth;
      if (m % 12 === 0) out.push({ year: m / 12, paid: perMonth * m, value });
    }
    return out;
  });
  const end = $derived(series.at(-1) ?? { year: 0, paid: 0, value: 0 });
  const ciBuild = $derived.by(() => {
    const data = series;
    return (t: ChartTheme): ChartConfiguration<'bar'> => ({
      type: 'bar',
      data: {
        labels: data.map((d) => `${d.year} J.`),
        datasets: [
          { label: 'Eingezahlt', data: data.map((d) => Math.round(d.paid * 100)), backgroundColor: '#3B82F6', borderRadius: 3, stack: 's' },
          { label: 'Zinsen & Erträge', data: data.map((d) => Math.round((d.value - d.paid) * 100)), backgroundColor: t.positive, borderRadius: 3, stack: 's' },
        ],
      },
      options: {
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, color: t.text2 } }, tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${formatCents(c.raw as number, { whole: true })}` } } },
        scales: { x: { stacked: true, grid: { display: false }, ticks: { maxTicksLimit: 10 } }, y: { stacked: true, ticks: { callback: euroTickCompact }, grid: { color: t.border } } },
      },
    });
  });

  // Produkte
  let filter = $state<'all' | 'safe' | 'long'>('all');
  const products = $derived(PRODUCTS.filter((p) => filter === 'all' || (filter === 'safe' ? p.safety >= 4 : p.returnChance >= 3)));
  const meterLabel = ['', 'sehr gering', 'gering', 'mittel', 'hoch', 'sehr hoch'];

  // Artikel-Suche
  let query = $state('');
  const norm = (s: string) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
  const articles = $derived.by(() => {
    const q = norm(query.trim());
    if (!q) return ARTICLES;
    const terms = q.split(/\s+/);
    return ARTICLES.filter((a) => terms.every((t) => norm(articleText(a)).includes(t)));
  });
  const glossaryHits = $derived.by(() => {
    const q = norm(query.trim());
    if (!q) return [];
    return GLOSSARY.filter((g) => norm(`${g.term} ${g.what}`).includes(q)).slice(0, 6);
  });

  /** In-Seiten-Sprung ohne Hash (der Hash gehört dem Router). */
  function jump(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  const colorVar: Record<Product['color'], string> = { accent: '', green: 'green', teal: 'teal', blue: 'blue', violet: 'violet', red: 'red' };
</script>

<section class="hero intro">
  <div class="grow">
    <div class="eyebrow">Lernen</div>
    <h1 class="m0">Finanzwissen – einfach erklärt</h1>
    <p class="lead">Keine Vorkenntnisse nötig. Hier erfährst du, welche Konten und Geldanlagen es gibt, wofür sie gut sind und wie viel Geld wohin gehört – mit deinen eigenen Zahlen, wo es geht.</p>
    <div class="jump">
      <button type="button" class="jchip" onclick={() => jump('pyramide')}><span class="d" style:background="#16A34A"></span>Womit fange ich an?</button>
      <button type="button" class="jchip" onclick={() => jump('aufteilung')}><span class="d" style:background="#F59E0B"></span>Wie viel wofür?</button>
      <button type="button" class="jchip" onclick={() => jump('produkte')}><span class="d" style:background="#3B82F6"></span>Welche Konten gibt es?</button>
      <button type="button" class="jchip" onclick={() => jump('zinseszins')}><span class="d" style:background="#8B5CF6"></span>Wie wächst Geld?</button>
      <a href={href('/knowledge/glossar')} class="jchip"><span class="d" style:background="#64748B"></span>Begriffe A–Z</a>
    </div>
  </div>
</section>

<!-- 1. Pyramide -->
<h2 class="section-title" id="pyramide"><span class="num-badge">1</span> Die Geld-Pyramide: Womit fange ich an?</h2>
<p class="section-sub">Wie bei einem Haus braucht es zuerst ein Fundament. Arbeite dich von unten nach oben – jede Stufe macht die nächste sicherer. Tippe auf eine Stufe.</p>
<section class="card pyr-card">
  <div class="pyramid" role="group" aria-label="Stufen der Geld-Pyramide">
    {#each [...PYRAMID].reverse() as p (p.level)}
      <button
        class="lvl"
        class:sel={shownLevel === p.level}
        style:--c={p.color}
        style:--w="{40 + (5 - p.level) * 15}%"
        onclick={() => (openLevel = p.level)}
        aria-pressed={shownLevel === p.level}
      >
        <span class="lt">{p.level}. {p.title}</span>
        {#if myLevel === p.level && hasData}<span class="here">📍 Du bist hier</span>{:else}<span class="ls">{p.short}</span>{/if}
      </button>
    {/each}
  </div>
  <div class="lvl-detail" style:--c={levelInfo.color}>
    <div class="row nowrap"><span class="lvl-n">{levelInfo.level}</span><h3 class="m0">{levelInfo.title}: {levelInfo.short}</h3></div>
    <ul>{#each levelInfo.points as pt (pt)}<li>{pt}</li>{/each}</ul>
    <div class="row">
      {#each levelInfo.tools as t (t.path)}<a class="btn small" href={href(t.path)}>{t.label} <Icon name="chevron-right" size={14} /></a>{/each}
    </div>
    {#if hasData && myLevel === levelInfo.level}
      <div class="notice info">Nach deinen Daten ist das gerade deine Stufe. {#if firstOpen(steps)}Nächster Schritt: <strong>{firstOpen(steps)!.title}</strong>.{/if}</div>
    {/if}
  </div>
</section>

<!-- 2. 50/30/20 -->
<h2 class="section-title" id="aufteilung"><span class="num-badge">2</span> Wie viel wofür? Die 50-30-20-Regel</h2>
<p class="section-sub">Eine einfache Faustregel, wie du dein Netto-Einkommen aufteilen kannst. Sie ist kein Gesetz – aber ein guter Kompass.</p>
<section class="card stack">
  <label class="field inc"><span>Dein monatliches Netto-Einkommen (€)</span>
    <input class="num" inputmode="numeric" bind:value={income} />
  </label>
  <div class="rule">
    <div class="rseg needs" style:flex="50"><strong>50 %</strong><span>Bedürfnisse</span><em>{formatCents(Math.round(incomeCents * 0.5), { whole: true })}</em></div>
    <div class="rseg wants" style:flex="30"><strong>30 %</strong><span>Wünsche</span><em>{formatCents(Math.round(incomeCents * 0.3), { whole: true })}</em></div>
    <div class="rseg save" style:flex="20"><strong>20 %</strong><span>Sparen</span><em>{formatCents(Math.round(incomeCents * 0.2), { whole: true })}</em></div>
  </div>
  <div class="grid cols-3 rule-ex">
    <div><span class="sw needs"></span><strong>Bedürfnisse</strong><p>Was du zum Leben brauchst: Miete, Strom, Lebensmittel, Versicherungen, Fahrtkosten. Entspricht ungefähr deinen <strong>Fixkosten</strong>.<InfoTip id="fixkosten" size="sm" /></p></div>
    <div><span class="sw wants"></span><strong>Wünsche</strong><p>Was das Leben schön macht: Restaurant, Hobbys, Urlaub, Shopping, Streaming. Entspricht ungefähr deinen <strong>variablen Ausgaben</strong>.<InfoTip id="variabel" size="sm" /></p></div>
    <div><span class="sw save"></span><strong>Sparen</strong><p>Für dich in der Zukunft: Notgroschen, Sparziele, Altersvorsorge. Am besten direkt nach Gehaltseingang per Dauerauftrag.<InfoTip id="sparquote" size="sm" /></p></div>
  </div>
  {#if mine}
    <div class="mine">
      <h3 class="m0">Und bei dir? <small class="muted">(Durchschnitt deiner letzten Monate)</small></h3>
      <div class="rule small">
        <div class="rseg needs" style:flex={Math.max(mine.fixed, 0.02)}><strong>{formatPercent(mine.fixed)}</strong></div>
        <div class="rseg wants" style:flex={Math.max(mine.variable, 0.02)}><strong>{formatPercent(mine.variable)}</strong></div>
        {#if mine.rest > 0}<div class="rseg save" style:flex={mine.rest}><strong>{formatPercent(mine.rest)}</strong></div>{/if}
      </div>
      <p class="m0">
        {#if mine.rest >= 0.2}Sehr gut – du legst mindestens 20 % zurück.
        {:else if mine.rest >= 0.1}Ordentlich – mit etwas Feintuning schaffst du 20 %.
        {:else if mine.rest > 0}Es bleibt wenig übrig. Schau im Monatsrückblick, wo am meisten Geld hinfließt.
        {:else}Du gibst im Schnitt alles aus, was reinkommt. Ein Budget kann helfen.{/if}
        {#if mine.fixed > 0.55} Deine Fixkosten liegen über 50 % – prüfe Verträge und Abos.{/if}
      </p>
    </div>
  {/if}
</section>

<!-- 3. Notgroschen -->
<h2 class="section-title" id="notgroschen"><span class="num-badge">3</span> Der Notgroschen: Wie viel brauchst du?</h2>
<p class="section-sub">Das wichtigste Polster überhaupt. Es fängt Unerwartetes ab, damit du nie den teuren Dispo nutzen musst.</p>
<section class="card stack">
  <div class="row between">
    <span>Wie viele Monatsausgaben sollen es sein?</span>
    <div class="segmented" role="group" aria-label="Monate">
      {#each [3, 4, 5, 6] as m (m)}<button aria-pressed={emMonths === m} onclick={() => (emMonths = m)}>{m} Monate</button>{/each}
    </div>
  </div>
  <div class="months-row" aria-hidden="true">
    {#each Array(6) as _, i (i)}
      <div class="mbox" class:on={i < emMonths} class:have={em.hasAccounts && em.current >= monthly * (i + 1)}>
        <Icon name="cash" size={18} /><span>{i + 1}</span>
      </div>
    {/each}
  </div>
  <p class="big-line">{emMonths} × {formatCents(monthly, { whole: true })} = <strong>{formatCents(monthly * emMonths, { whole: true })}</strong></p>
  <p class="muted m0">
    {#if living.living > 0}Gerechnet mit deinen Lebenshaltungskosten von {formatCents(living.living, { whole: true })} pro Monat.{:else}Beispiel mit 1.800 € Monatsausgaben – sobald du Buchungen importierst, rechnet die App mit deinen Zahlen.{/if}
    {#if em.hasAccounts} Grün markiert: so viele Monate deckt dein Notgroschen heute ({formatCents(em.current, { whole: true })}).{/if}
  </p>
  <div class="grid cols-3 em-tips">
    <div><span class="tile-ic green"><Icon name="piggy" /></span><p><strong>Wo?</strong> Auf einem eigenen Tagesgeldkonto – getrennt vom Girokonto, damit du ihn nicht aus Versehen ausgibst.</p></div>
    <div><span class="tile-ic blue"><Icon name="target" /></span><p><strong>Wie?</strong> Per Dauerauftrag jeden Monat einen festen Betrag, bis das Ziel erreicht ist.</p></div>
    <div><span class="tile-ic red"><Icon name="alert" /></span><p><strong>Wofür nicht?</strong> Urlaub oder neue Möbel sind keine Notfälle – dafür gibt es Sparziele.</p></div>
  </div>
</section>

<!-- 4. Produkte -->
<h2 class="section-title" id="produkte"><span class="num-badge">4</span> Welche Konten und Geldanlagen gibt es?</h2>
<p class="section-sub">Jede Anlage hat einen Zweck. Die wichtigste Frage ist nicht „Was bringt am meisten?“, sondern „<strong>Wann brauche ich das Geld?</strong>“</p>

<section class="card ladder-card">
  <div class="ladder-axis"><span>sicher & jederzeit verfügbar</span><span>mehr Ertragschance – aber Schwankungen</span></div>
  <div class="ladder">
    {#each ['giro', 'tagesgeld', 'festgeld', 'anleihen', 'aktien-etf', 'aktien', 'krypto'] as id, i (id)}
      {@const p = PRODUCTS.find((x) => x.id === id)!}
      <button type="button" class="rung" onclick={() => jump(`p-${id}`)} style:--i={i}><span class="tile-ic {colorVar[p.color]}"><Icon name={p.icon} size={18} /></span><span>{p.name.replace('Breit gestreuter ', '')}</span></button>
    {/each}
  </div>
</section>

<div class="row filter">
  <div class="segmented" role="group" aria-label="Filter">
    <button aria-pressed={filter === 'all'} onclick={() => (filter = 'all')}>Alle</button>
    <button aria-pressed={filter === 'safe'} onclick={() => (filter = 'safe')}>Sicher</button>
    <button aria-pressed={filter === 'long'} onclick={() => (filter = 'long')}>Mit Ertragschance</button>
  </div>
</div>
<div class="products">
  {#each products as p (p.id)}
    <article class="card prod" id="p-{p.id}">
      <header class="row nowrap"><span class="tile-ic {colorVar[p.color]}"><Icon name={p.icon} /></span><div class="grow"><h3 class="m0">{p.name}</h3><small class="muted">{p.horizon} · Stufe {p.level}</small></div></header>
      <p class="m0">{p.purpose}</p>
      <dl class="meters">
        {#each [['Sicherheit', p.safety, 'safe'], ['Verfügbarkeit', p.access, 'acc'], ['Ertragschance', p.returnChance, 'ret']] as [l, v, cls] (l)}
          <dt>{l}</dt>
          <dd><span class="meter {cls}" title="{l}: {meterLabel[v as number]}">{#each [1, 2, 3, 4, 5] as k (k)}<i class:on={k <= (v as number)}></i>{/each}</span><span class="sr-only">{meterLabel[v as number]}</span></dd>
        {/each}
      </dl>
      <div class="howmuch"><strong>Wie viel?</strong> {p.howMuch}</div>
      {#if p.caution}<div class="caution"><Icon name="alert" size={14} /> {p.caution}</div>{/if}
    </article>
  {/each}
</div>
<p class="disclaimer">Ausführliche Tabelle mit Einlagensicherung, Steuern und Besonderheiten: <a href={href('/knowledge/anlageformen')}>Übersicht der Anlageformen</a>.</p>

<!-- 5. Zinseszins -->
<h2 class="section-title" id="zinseszins"><span class="num-badge">5</span> Zinseszins: Wie Geld mit der Zeit wächst</h2>
<p class="section-sub">Erträge, die du wieder anlegst, bringen selbst wieder Erträge. Deshalb ist <strong>früh anfangen</strong> oft wichtiger als hohe Beträge. Probier es aus:</p>
<section class="card stack">
  <div class="grid cols-3 sliders">
    <label class="field"><span>Monatlich: <strong>{perMonth} €</strong></span><input type="range" min="25" max="1000" step="25" bind:value={perMonth} /></label>
    <label class="field"><span>Dauer: <strong>{years} Jahre</strong></span><input type="range" min="1" max="40" bind:value={years} /></label>
    <label class="field"><span>Ertrag pro Jahr: <strong>{rate} %</strong><InfoTip id="rendite" size="sm" /></span><input type="range" min="0" max="9" step="0.5" bind:value={rate} /></label>
  </div>
  <div class="ci-result">
    <div><small>Eingezahlt</small><strong class="blue">{formatCents(Math.round(end.paid * 100), { whole: true })}</strong></div>
    <div><small>Zinsen & Erträge</small><strong class="positive">{formatCents(Math.round((end.value - end.paid) * 100), { whole: true })}</strong></div>
    <div><small>Am Ende</small><strong>{formatCents(Math.round(end.value * 100), { whole: true })}</strong></div>
  </div>
  <Chart build={ciBuild} height={260} label="Zinseszins: Einzahlungen und Erträge über {years} Jahre" />
  <p class="muted m0">Zum Vergleich: Tagesgeld brachte zuletzt grob 1–3 %, breite Aktien-ETFs historisch im langen Schnitt etwa 5–7 % pro Jahr – mit starken Schwankungen und ohne Garantie. Inflation (Ziel 2 %) verringert die Kaufkraft. <a href={href('/simulations/plan')}>Ausführlicher Sparplan-Rechner</a></p>
</section>

<!-- 6. Glossar & Artikel -->
<h2 class="section-title" id="mehr"><span class="num-badge">6</span> Nachschlagen &amp; vertiefen</h2>
<label class="search"><span class="sr-only">Wissen durchsuchen</span>
  <Icon name="search" size={18} />
  <input type="search" bind:value={query} placeholder="Begriff suchen, z. B. Tagesgeld, Sparquote, Vorabpauschale" />
</label>
{#if glossaryHits.length}
  <div class="gl-hits">
    {#each glossaryHits as g (g.id)}<a class="card gl" href={href(`/knowledge/glossar?g=${g.id}`)}><strong>{g.term}</strong><small class="muted">{g.what}</small></a>{/each}
  </div>
{/if}
<div class="grid cols-2">
  <a class="card art-link glossary" href={href('/knowledge/glossar')}>
    <span class="tile-ic violet"><Icon name="book" /></span>
    <span class="grow"><strong>Begriffe von A bis Z</strong><small class="muted d-block">{GLOSSARY.length} Begriffe in einfachen Worten – von Budget bis Zinseszins.</small></span>
    <Icon name="chevron-right" />
  </a>
  {#each articles as a (a.id)}
    <a class="card art-link" href={href(`/knowledge/${a.id}`)}>
      <span class="tile-ic blue"><Icon name="book" /></span>
      <span class="grow"><strong>{a.title}</strong><small class="muted d-block">{a.summary}</small></span>
      <Icon name="chevron-right" />
    </a>
  {/each}
</div>
<p class="disclaimer">{STAND}. {CHECK_HINT}</p>

<style>
  .intro { margin-bottom: var(--s-4); }
  .eyebrow { font-size: 0.78rem; font-weight: 750; letter-spacing: 0.06em; text-transform: uppercase; color: var(--accent-strong); }
  .lead { font-size: 1.05rem; line-height: 1.6; max-width: 62ch; margin: var(--s-2) 0 var(--s-4); }
  .jump { display: flex; flex-wrap: wrap; gap: 8px; }
  .jchip { font: inherit; color: inherit; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px; background: var(--surface); border: 1px solid var(--border); text-decoration: none; font-weight: 600; font-size: 0.9rem; }
  .jchip:hover { border-color: var(--text-3); }
  .d { width: 10px; height: 10px; border-radius: 50%; }
  .num-badge { width: 28px; height: 28px; border-radius: 50%; background: var(--text); color: var(--bg); display: inline-grid; place-items: center; font-size: 0.85rem; flex: none; }
  .section-title { scroll-margin-top: 80px; }
  .d-block { display: block; }
  .nowrap { flex-wrap: nowrap; }

  /* Pyramide */
  .pyr-card { display: grid; gap: var(--s-5); }
  @media (min-width: 1000px) { .pyr-card { grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); align-items: start; } }
  .pyramid { display: flex; flex-direction: column; align-items: center; gap: 4px; }
  .lvl {
    width: var(--w); min-height: 62px; border: 0; cursor: pointer; color: #fff; position: relative;
    background: var(--c); display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 8px 12px;
    clip-path: polygon(6% 0, 94% 0, 100% 100%, 0 100%); transition: transform var(--duration), filter var(--duration); filter: saturate(0.85);
  }
  .lvl:first-child { clip-path: polygon(18% 0, 82% 0, 100% 100%, 0 100%); min-height: 66px; }
  .lvl:hover { filter: saturate(1.1) brightness(1.05); }
  .lvl.sel { filter: saturate(1.2); transform: scale(1.03); }
  .lt { font-weight: 750; font-size: 0.95rem; text-shadow: 0 1px 2px rgba(0,0,0,0.25); }
  .ls { font-size: 0.78rem; opacity: 0.95; text-shadow: 0 1px 2px rgba(0,0,0,0.25); }
  .here { margin-top: 3px; background: #fff; color: #111; font-size: 0.7rem; font-weight: 750; padding: 1px 8px; border-radius: 999px; white-space: nowrap; }
  @media (max-width: 640px) { .lvl { width: calc(var(--w) + 10%); max-width: 100%; } }
  .lvl-detail { border-left: 5px solid var(--c); background: var(--surface-2); border-radius: 12px; padding: var(--s-4); display: flex; flex-direction: column; gap: var(--s-3); }
  .lvl-detail ul { margin: 0; padding-left: 1.2em; line-height: 1.6; }
  .lvl-n { width: 30px; height: 30px; border-radius: 50%; background: var(--c); color: #fff; display: grid; place-items: center; font-weight: 750; flex: none; }

  /* 50/30/20 */
  .inc { max-width: 320px; }
  .rule { display: flex; gap: 4px; border-radius: 14px; overflow: hidden; min-height: 86px; }
  .rule.small { min-height: 40px; }
  .rseg { display: flex; flex-direction: column; justify-content: center; align-items: center; color: #fff; padding: 8px; min-width: 0; text-align: center; }
  .rseg strong { font-size: 1.2rem; }
  .rseg span { font-size: 0.85rem; font-weight: 600; }
  .rseg em { font-style: normal; font-size: 0.95rem; font-weight: 700; font-variant-numeric: tabular-nums; }
  .needs { background: #F59E0B; }
  .wants { background: #3B82F6; }
  .save { background: #16A34A; }
  .rule-ex p { margin: 4px 0 0; color: var(--text-2); font-size: 0.92rem; line-height: 1.55; }
  .sw { display: inline-block; width: 12px; height: 12px; border-radius: 3px; margin-right: 8px; vertical-align: -1px; }
  .mine { background: var(--surface-2); border-radius: 12px; padding: var(--s-4); display: flex; flex-direction: column; gap: var(--s-3); }

  /* Notgroschen */
  .months-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
  .mbox { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 10px 4px; border-radius: 12px; border: 2px dashed var(--border); color: var(--text-3); font-weight: 700; transition: all var(--duration); }
  .mbox.on { border-style: solid; border-color: #F59E0B; background: var(--accent-soft); color: var(--text); }
  .mbox.on.have { border-color: var(--positive); background: var(--positive-soft); }
  .big-line { font-size: 1.3rem; margin: 0; font-variant-numeric: tabular-nums; }
  .em-tips > div { display: flex; gap: var(--s-3); align-items: flex-start; }
  .em-tips p { margin: 0; font-size: 0.92rem; color: var(--text-2); line-height: 1.5; }

  /* Leiter */
  .ladder-card { padding-bottom: var(--s-4); margin-bottom: var(--s-3); }
  .ladder-axis { display: flex; justify-content: space-between; font-size: 0.78rem; font-weight: 650; color: var(--text-3); text-transform: uppercase; letter-spacing: 0.04em; position: relative; padding-bottom: 10px; margin-bottom: 10px; gap: var(--s-3); }
  .ladder-axis::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 6px; border-radius: 999px; background: linear-gradient(90deg, #16A34A, #EAB308, #F97316, #EF4444); }
  .ladder-axis span:last-child { text-align: right; }
  .ladder { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; align-items: end; }
  .rung { font: inherit; color: inherit; background: none; border: 0; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; font-size: 0.8rem; font-weight: 600; text-decoration: none; padding-top: calc(var(--i) * 10px); hyphens: auto; overflow-wrap: anywhere; }
  @media (max-width: 640px) { .ladder { grid-template-columns: repeat(4, minmax(0, 1fr)); row-gap: var(--s-3); } .rung { padding-top: 0; } }

  .filter { margin-bottom: var(--s-3); }
  .products { display: grid; gap: var(--s-3); grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); }
  .prod { display: flex; flex-direction: column; gap: var(--s-3); scroll-margin-top: 80px; }
  .prod header { gap: var(--s-3); align-items: center; }
  .meters { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 0; font-size: 0.85rem; align-items: center; }
  .meters dt { color: var(--text-2); }
  .meters dd { margin: 0; }
  .meter { display: inline-flex; gap: 3px; }
  .meter i { width: 18px; height: 8px; border-radius: 4px; background: var(--surface-2); }
  .meter.safe i.on { background: #16A34A; }
  .meter.acc i.on { background: #0EA5E9; }
  .meter.ret i.on { background: #F97316; }
  .howmuch { background: var(--accent-soft); border-radius: 10px; padding: 8px 12px; font-size: 0.9rem; line-height: 1.5; }
  .caution { display: flex; gap: 6px; align-items: flex-start; font-size: 0.85rem; color: var(--negative); line-height: 1.45; }
  .caution :global(svg) { flex: none; margin-top: 2px; }

  /* Zinseszins */
  .sliders .field span { display: flex; align-items: center; gap: 4px; }
  .ci-result { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--s-2); }
  .ci-result > div { background: var(--surface-2); border-radius: 12px; padding: 10px 14px; display: flex; flex-direction: column; min-width: 0; }
  .ci-result small { color: var(--text-2); font-size: 0.8rem; }
  .ci-result strong { font-size: clamp(1rem, 2.6vw, 1.35rem); font-variant-numeric: tabular-nums; }
  .blue { color: #3B82F6; }

  /* Suche */
  .search { position: relative; display: block; margin-bottom: var(--s-3); }
  .search :global(svg) { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--text-3); }
  .search input { padding-left: 38px; }
  .gl-hits { display: grid; gap: var(--s-2); grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); margin-bottom: var(--s-3); }
  .gl { display: flex; flex-direction: column; gap: 2px; padding: var(--s-3) var(--s-4); }
  .art-link { display: flex; align-items: center; gap: var(--s-3); }
  .art-link.glossary { border: 2px solid var(--violet); }
  .disclaimer { margin-top: var(--s-4); }
</style>
