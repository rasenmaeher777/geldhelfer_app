<script lang="ts">
  import TableScroll from '../../components/TableScroll.svelte';
  import type { ParsedCsv } from '../../lib/csv/parser';
  import type { MappingOptions } from '../../lib/csv/importer';
  import { DATE_FORMATS } from '../../lib/dates';
  import { NUMBER_FORMATS } from '../../lib/money';
  import InfoTip from '../../components/InfoTip.svelte';
  import type { ColumnMapping } from '../../lib/types';

  let { parsed, opts = $bindable(), onnext, oncancel }:
    { parsed: ParsedCsv; opts: MappingOptions; onnext: () => void; oncancel: () => void } = $props();

  let split = $state(opts.mapping.amount == null && opts.mapping.debit != null);
  const sample = $derived(parsed.rows.slice(0, 5));
  const info = $derived([
    `${parsed.rows.length} Zeilen`,
    `Trennzeichen „${parsed.delimiter === '\t' ? 'Tab' : parsed.delimiter}“`,
    `Zeichensatz ${parsed.encoding === 'utf-8' ? 'UTF-8' : 'Windows-1252'}`,
    ...(parsed.preambleLines ? [`${parsed.preambleLines} Vorspann-Zeilen übersprungen`] : []),
  ].join(' · '));

  type Field = keyof ColumnMapping;
  const fields: { key: Field; label: string; required?: boolean; show?: () => boolean }[] = [
    { key: 'date', label: 'Datum', required: true },
    { key: 'amount', label: 'Betrag', required: true, show: () => !split },
    { key: 'debit', label: 'Soll (Ausgang)', required: true, show: () => split },
    { key: 'credit', label: 'Haben (Eingang)', required: true, show: () => split },
    { key: 'counterparty', label: 'Gegenpartei' },
    { key: 'purpose', label: 'Verwendungszweck' },
    { key: 'balance', label: 'Saldo (optional)' },
  ];

  const valid = $derived(opts.mapping.date != null && (split ? opts.mapping.debit != null || opts.mapping.credit != null : opts.mapping.amount != null));

  function setField(key: Field, v: string) {
    const idx = v === '' ? null : Number(v);
    opts.mapping = { ...opts.mapping, [key]: key === 'date' ? (idx ?? 0) : idx };
  }

  function toggleSplit(s: boolean) {
    split = s;
    if (s) opts.mapping = { ...opts.mapping, amount: null };
    else opts.mapping = { ...opts.mapping, debit: null, credit: null };
  }
</script>

<div class="stack">
  <section class="card stack">
    <h2>Vorschau der Datei</h2>
    <p class="muted m0">{info}</p>
    <TableScroll label="Vorschau der ersten Zeilen">
      <table class="table preview">
        <thead><tr>{#each parsed.headers as h, i (i)}<th>{h || `Spalte ${i + 1}`}</th>{/each}</tr></thead>
        <tbody>
          {#each sample as row, ri (ri)}<tr>{#each parsed.headers as _, ci (ci)}<td>{row[ci] ?? ''}</td>{/each}</tr>{/each}
        </tbody>
      </table>
    </TableScroll>
    <p class="disclaimer">Diese Vorschau existiert nur im Arbeitsspeicher deines Geräts.</p>
  </section>

  <section class="card stack">
    <h2>Spalten zuordnen<InfoTip id="zahlformat" /></h2>
    <p class="muted m0">Die App hat die Spalten bereits erraten. Prüfe nur, ob „Datum“ und „Betrag“ stimmen – den Rest kannst du so lassen.</p>
    <div class="segmented" role="group" aria-label="Betragsspalten">
      <button aria-pressed={!split} onclick={() => toggleSplit(false)}>Eine Betragsspalte</button>
      <button aria-pressed={split} onclick={() => toggleSplit(true)}>Soll/Haben getrennt</button>
    </div>
    <div class="form-grid">
      {#each fields.filter((f) => !f.show || f.show()) as f (f.key)}
        <label class="field"><span>{f.label}{f.required ? ' *' : ''}</span>
          <select value={opts.mapping[f.key] ?? ''} onchange={(e) => setField(f.key, (e.currentTarget as HTMLSelectElement).value)}>
            {#if !f.required || f.key !== 'date'}<option value="">– nicht vorhanden –</option>{/if}
            {#each parsed.headers as h, i (i)}<option value={i}>{h || `Spalte ${i + 1}`}</option>{/each}
          </select>
        </label>
      {/each}
      <label class="field"><span>Datumsformat</span>
        <select bind:value={opts.dateFormat}>{#each DATE_FORMATS as d (d.value)}<option value={d.value}>{d.label}</option>{/each}</select>
      </label>
      <label class="field"><span>Zahlformat – wie stehen Beträge in der Datei?</span>
        <select bind:value={opts.numberFormat}>{#each NUMBER_FORMATS as f (f.value)}<option value={f.value}>{f.label}</option>{/each}</select>
      </label>
    </div>
    <label class="check"><input type="checkbox" bind:checked={opts.invertSign} /> <span>Vorzeichen umkehren (Datei zeigt Ausgaben als positive Beträge)</span></label>
    <div class="row">
      <button class="btn" onclick={oncancel}>Abbrechen</button>
      <button class="btn primary" disabled={!valid} onclick={onnext}>Weiter zur Vorschau</button>
    </div>
  </section>
</div>

<style>
  .m0 { margin: 0; }
  .preview td, .preview th { white-space: nowrap; max-width: 220px; overflow: hidden; text-overflow: ellipsis; font-size: 0.82rem; }
</style>
