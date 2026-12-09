<script lang="ts">
  import AmountInput from '../../components/AmountInput.svelte';
  import PercentInput from '../../components/PercentInput.svelte';
  import { db } from '../../lib/session.svelte';
  import { market } from '../../lib/market.svelte';
  import { estimateVorabpauschale } from '../../lib/calc/tax';
  import { holdingValue } from '../../lib/calc/wealth';
  import { FUND_TYPES, type FundType } from '../../lib/types';
  import { formatCents } from '../../lib/money';

  const year = String(new Date().getFullYear());
  const cfg = market.config.tax;
  const funds = db.holdings.filter((h) => h.fundType !== 'kein');
  let pick = $state('');
  let valueStart: number | null = $state(1000000);
  let valueEnd: number | null = $state(1100000);
  let dist: number | null = $state(0);
  let fundType: FundType = $state('aktienfonds');
  let basiszins = $state(cfg.basiszins[year] ?? Object.values(cfg.basiszins).at(-1) ?? 0.032);
  const allowanceTotal = (db.settings.jointAssessment ? cfg.sparerpauschbetrag.joint : cfg.sparerpauschbetrag.single) * 100;
  let allowanceLeft: number | null = $state(Math.max(0, allowanceTotal - db.settings.allowanceUsedCents));
  let church = $state(db.settings.churchTaxRate);

  function fromHolding(id: string) {
    pick = id;
    const h = db.holdings.find((x) => x.id === id);
    if (!h) return;
    fundType = h.fundType;
    valueEnd = holdingValue(h, market.data);
    if (h.valueAtYearStartCents != null) valueStart = h.valueAtYearStartCents;
  }

  const r = $derived(estimateVorabpauschale({ valueStart: valueStart ?? 0, valueEnd: valueEnd ?? 0, distributions: dist ?? 0, basiszins, fundType, allowanceLeft: allowanceLeft ?? 0, churchRate: church, tax: cfg }));
</script>

<section class="card stack">
  <div class="notice warn"><strong>Schätzung</strong> – vereinfachte Berechnung der Vorabpauschale für ein Kalenderjahr (z. B. ohne unterjährigen Kauf). Die tatsächliche Abrechnung erfolgt durch deine Bank Anfang des Folgejahres.</div>
  {#if funds.length}
    <label class="field"><span>Werte aus Depot-Position übernehmen</span>
      <select value={pick} onchange={(e) => fromHolding((e.currentTarget as HTMLSelectElement).value)}>
        <option value="">– manuell –</option>{#each funds as h (h.id)}<option value={h.id}>{h.name}</option>{/each}
      </select>
    </label>
  {/if}
  <div class="form-grid">
    <AmountInput id="vp-s" label="Wert zum Jahresanfang" bind:value={valueStart} />
    <AmountInput id="vp-e" label="Wert zum Jahresende (geschätzt)" bind:value={valueEnd} />
    <AmountInput id="vp-d" label="Ausschüttungen im Jahr" bind:value={dist} />
    <label class="field"><span>Fondsart</span><select bind:value={fundType}>{#each FUND_TYPES as f (f.value)}<option value={f.value}>{f.label}</option>{/each}</select></label>
    <PercentInput id="vp-b" label="Basiszins (aus config.json)" bind:value={basiszins} min={-5} max={10} />
    <AmountInput id="vp-a" label="Noch freier Sparerpauschbetrag" bind:value={allowanceLeft} />
    <label class="field"><span>Kirchensteuer</span><select bind:value={church}><option value={0}>keine</option><option value={0.08}>8 %</option><option value={0.09}>9 %</option></select></label>
  </div>
  <table class="table">
    <tbody>
      <tr><td>Basisertrag (Wert × Basiszins × 0,7)</td><td class="r num">{formatCents(r.basisertrag)}</td></tr>
      <tr><td>Vorabpauschale</td><td class="r num">{formatCents(r.vorabpauschale)}</td></tr>
      <tr><td>− Teilfreistellung</td><td class="r num">{formatCents(-r.teilfreistellung)}</td></tr>
      <tr><td>Steuerpflichtig</td><td class="r num">{formatCents(r.taxable)}</td></tr>
      <tr><td>− Sparerpauschbetrag</td><td class="r num">{formatCents(-r.allowanceUsed)}</td></tr>
      <tr><td>Abgeltungsteuer</td><td class="r num">{formatCents(r.abgeltung)}</td></tr>
      <tr><td>Solidaritätszuschlag</td><td class="r num">{formatCents(r.soli)}</td></tr>
      {#if church}<tr><td>Kirchensteuer</td><td class="r num">{formatCents(r.church)}</td></tr>{/if}
      <tr class="total"><td><strong>Geschätzte Steuer</strong></td><td class="r num"><strong>{formatCents(r.totalTax)}</strong></td></tr>
    </tbody>
  </table>
  <p class="disclaimer">Parameter (Basiszins, Steuersätze, Teilfreistellung) aus config.json, Stand {market.config.updated}. Keine Steuerberatung.</p>
</section>

<style>.total td { border-top: 2px solid var(--border); }</style>
