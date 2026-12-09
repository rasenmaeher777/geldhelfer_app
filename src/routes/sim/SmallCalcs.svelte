<script lang="ts">
  import InfoTip from '../../components/InfoTip.svelte';
  import AmountInput from '../../components/AmountInput.svelte';
  import PercentInput from '../../components/PercentInput.svelte';
  import { allTx, db } from '../../lib/session.svelte';
  import { emergencyStatus, livingFor } from '../../lib/calc/summary';
  import { compound, emergencyPlan } from '../../lib/calc/simulate';
  import { formatCents, formatPercent } from '../../lib/money';
  import { addMonths, currentMonth, formatMonth } from '../../lib/dates';

  let { mode }: { mode: 'emergency' | 'interest' } = $props();

  const living = livingFor(db, allTx());
  const em = emergencyStatus(db, allTx(), living);
  let lc: number | null = $state(living.living || 200000);
  let factor = $state(db.settings.emergencyFactor);
  let cur: number | null = $state(em.current);
  let rate: number | null = $state(Math.max(0, living.freeSavings) || 30000);
  const ep = $derived(emergencyPlan(lc ?? 0, factor, cur ?? 0, rate ?? 0));

  const rateAccounts = db.accounts.filter((a) => a.interestRate != null);
  let capital: number | null = $state(1000000);
  let ir = $state(rateAccounts[0]?.interestRate ?? 0.02);
  let years = $state(5);
  let deposit: number | null = $state(0);
  const ci = $derived(compound(capital ?? 0, ir, Math.max(1, years || 1), deposit ?? 0));
</script>

{#if mode === 'emergency'}
  <section class="card stack">
    <div class="form-grid">
      <AmountInput id="em-l" label="Lebenshaltung pro Monat" bind:value={lc} hint="aus deinen Daten vorbelegt" />
      <label class="field"><span>Faktor: {factor} Monate</span><input type="range" min="3" max="6" bind:value={factor} /></label>
      <AmountInput id="em-c" label="Bereits vorhanden" bind:value={cur} />
      <AmountInput id="em-r" label="Monatliche Sparrate" bind:value={rate} />
    </div>
    <div class="grid cols-3">
      <div><div class="card-title">Ziel</div><div class="kpi">{formatCents(ep.target, { whole: true })}</div></div>
      <div><div class="card-title">Fehlt noch</div><div class="kpi">{formatCents(ep.gap, { whole: true })}</div></div>
      <div><div class="card-title">Erreicht in</div><div class="kpi">{ep.months == null ? '–' : ep.months === 0 ? 'erreicht' : `${ep.months} Mon.`}</div>
        {#if ep.months}<div class="kpi-sub">etwa {formatMonth(addMonths(currentMonth(), ep.months))}</div>{/if}</div>
    </div>
    <p class="disclaimer">Faustregel: drei bis sechs Monatsausgaben auf Tagesgeld. Mehr bei unsicherem Einkommen, Selbstständigkeit oder Wohneigentum.</p>
  </section>
{:else}
  <section class="card stack">
    {#if rateAccounts.length}
      <label class="field"><span>Zins aus Konto übernehmen</span>
        <select onchange={(e) => { const a = rateAccounts.find((x) => x.id === (e.currentTarget as HTMLSelectElement).value); if (a?.interestRate != null) ir = a.interestRate; }}>
          {#each rateAccounts as a (a.id)}<option value={a.id}>{a.name} ({formatPercent(a.interestRate, 2)})</option>{/each}
        </select>
      </label>
    {/if}
    <div class="form-grid">
      <AmountInput id="ci-c" label="Anlagebetrag" bind:value={capital} />
      <PercentInput id="ci-r" label="Zinssatz p. a." bind:value={ir} min={0} max={20} />
      <label class="field"><span>Laufzeit: {years} Jahre</span><input type="range" min="1" max="40" bind:value={years} /></label>
      <AmountInput id="ci-d" label="Monatliche Einzahlung (optional)" bind:value={deposit} />
    </div>
    <div class="grid cols-2">
      <div><div class="card-title">Endbetrag</div><div class="kpi">{formatCents(ci.end)}</div></div>
      <div><div class="card-title">davon Zinsen</div><div class="kpi positive">{formatCents(ci.interest)}</div><InfoTip id="zinseszins" size="sm" /></div>
    </div>
    <p class="disclaimer">Monatliche Zinsgutschrift mit Zinseszins, gleichbleibender Zins angenommen, vor Steuern. Tagesgeldzinsen sind variabel.</p>
  </section>
{/if}
