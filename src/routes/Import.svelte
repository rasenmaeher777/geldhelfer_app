<script lang="ts">
  import { onDestroy } from 'svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import Icon from '../components/Icon.svelte';
  import Amount from '../components/Amount.svelte';
  import AccountSelect from '../components/AccountSelect.svelte';
  import CategorySelect from '../components/CategorySelect.svelte';
  import EmptyState from '../components/EmptyState.svelte';
  import MappingStep from './import/MappingStep.svelte';
  import AccountEditor from './wealth/AccountEditor.svelte';
  import RuleEditor from './settings/RuleEditor.svelte';
  import { db, mac, save, upsertTx } from '../lib/session.svelte';
  import { CsvError, parseCsvBytes, type ParsedCsv } from '../lib/csv/parser';
  import { detectMapping, detectNumberFormat, guessDateFormat, headerSignature } from '../lib/csv/detect';
  import { findProfile } from '../lib/csv/profiles';
  import { categorize, counterpartyMessage, dedupeMessages, extractRows, latestBalance, type MappingOptions, type RawRow, type RowError } from '../lib/csv/importer';
  import { detectRecurring } from '../lib/csv/recurring';
  import { matchRule } from '../lib/csv/rules';
  import { formatDate } from '../lib/dates';
  import { newId } from '../lib/id';
  import { href } from '../lib/router.svelte';
  import { accountName } from '../lib/lookup';
  import type { Rule, Tx } from '../lib/types';

  interface Row { raw: RawRow; hash: string; cpKey: string; dup: boolean; categoryId: string | null; label: string; touched: boolean }

  let step = $state<'select' | 'map' | 'preview' | 'done'>('select');
  let accountId: string | null = $state(db.accounts.find((a) => !a.archived)?.id ?? null);
  let parsed: ParsedCsv | null = $state(null);
  let fileName = $state('');
  let opts: MappingOptions = $state({ mapping: detectMapping([]), dateFormat: 'DD.MM.YYYY', numberFormat: 'de', invertSign: false });
  let profileId: string | null = $state(null);
  let rows: Row[] = $state([]);
  let errors: RowError[] = $state([]);
  let useBalance = $state(true);
  let busy = $state(false);
  let error = $state('');
  let dragging = $state(false);
  let accOpen = $state(false);
  let ruleOpen = $state(false);
  let rulePreset: Partial<Rule> | null = $state(null);
  let onlyUncategorized = $state(false);
  let result = $state({ added: 0, dups: 0, suggestions: 0 });

  const fresh = $derived(rows.filter((r) => !r.dup));
  const dups = $derived(rows.length - fresh.length);
  const uncategorized = $derived(fresh.filter((r) => !r.categoryId).length);
  const sumIn = $derived(fresh.filter((r) => r.raw.amount > 0).reduce((s, r) => s + r.raw.amount, 0));
  const sumOut = $derived(fresh.filter((r) => r.raw.amount < 0).reduce((s, r) => s + r.raw.amount, 0));
  const balance = $derived(rows.length ? latestBalance(rows.map((r) => r.raw)) : null);
  const visible = $derived((onlyUncategorized ? fresh.filter((r) => !r.categoryId) : fresh).slice(0, 300));

  /** Rohdaten (Gegenpartei, Verwendungszweck) aus dem Speicher entfernen. */
  function discard() {
    parsed = null; rows = []; errors = []; fileName = ''; profileId = null; error = '';
  }
  onDestroy(discard);

  async function onFile(file: File | undefined | null) {
    if (!file) return;
    error = '';
    if (!accountId) { error = 'Bitte wähle zuerst ein Konto.'; return; }
    if (file.size > 15 * 1024 * 1024) { error = 'Die Datei ist zu groß (max. 15 MB).'; return; }
    busy = true;
    try {
      const p = parseCsvBytes(await file.arrayBuffer());
      parsed = p;
      fileName = file.name;
      const sig = headerSignature(p.headers);
      const prof = findProfile(db.importProfiles, sig, accountId);
      if (prof) {
        profileId = prof.id;
        if (prof.accountId !== accountId && db.accounts.some((a) => a.id === prof.accountId && !a.archived)) accountId = prof.accountId;
        opts = { mapping: { ...prof.mapping }, dateFormat: prof.dateFormat, numberFormat: prof.numberFormat, invertSign: prof.invertSign };
        await buildPreview();
      } else {
        profileId = null;
        const mapping = detectMapping(p.headers);
        const amountCol = mapping.amount ?? mapping.debit ?? mapping.credit;
        opts = {
          mapping,
          dateFormat: guessDateFormat(p.rows.slice(0, 30).map((r) => r[mapping.date] ?? '')),
          numberFormat: detectNumberFormat(p.rows.slice(0, 30).map((r) => (amountCol != null ? r[amountCol] ?? '' : ''))),
          invertSign: false,
        };
        step = 'map';
      }
    } catch (e) {
      error = e instanceof CsvError ? e.message : 'Die Datei konnte nicht gelesen werden. Ist es eine CSV-Datei?';
      discard();
    } finally { busy = false; }
  }

  async function buildPreview() {
    if (!parsed || !accountId) return;
    busy = true; error = '';
    try {
      const { ok, errors: errs } = extractRows(parsed.rows, opts);
      errors = errs;
      if (!ok.length) { error = 'Keine Zeile konnte gelesen werden. Bitte prüfe Spaltenzuordnung, Datums- und Zahlformat.'; step = 'map'; return; }
      const msgs = dedupeMessages(accountId, ok);
      const [hashes, cps] = await Promise.all([
        Promise.all(msgs.map((m) => mac(m))),
        Promise.all(ok.map((r) => mac(counterpartyMessage(r)))),
      ]);
      const known = new Set(db.dedupe.hashes);
      rows = ok.map((raw, i) => ({ raw, hash: hashes[i]!, cpKey: cps[i]!, dup: known.has(hashes[i]!), ...categorize(db.rules, raw), touched: false }));
      step = 'preview';
    } finally { busy = false; }
  }

  function setCategory(r: Row, id: string | null) {
    r.categoryId = id;
    r.touched = true;
    if (!r.label) r.label = '';
  }

  function suggestKeyword(r: Row): string {
    const src = r.raw.counterparty || r.raw.purpose;
    return (src.split(/[\s,/*]+/).find((w) => w.length >= 3) ?? '').toUpperCase();
  }

  function createRule(r: Row) {
    rulePreset = { keyword: suggestKeyword(r), categoryId: r.categoryId ?? db.categories[0]?.id ?? '', label: r.label };
    ruleOpen = true;
  }

  function onRuleSaved(rule: Rule) {
    // Neue Regel auf noch nicht manuell geänderte Zeilen anwenden
    for (const r of rows) {
      if (r.touched || r.dup) continue;
      const m = matchRule([rule], { counterparty: r.raw.counterparty, purpose: r.raw.purpose, amount: r.raw.amount });
      if (m) { r.categoryId = m.categoryId; r.label = m.label || r.label; }
    }
  }

  function commit() {
    if (!accountId || !parsed) return;
    const acc = accountId;
    const txs: Tx[] = fresh.map((r) => ({ id: r.hash, date: r.raw.date, amount: r.raw.amount, accountId: acc, categoryId: r.categoryId, label: r.label.trim(), note: '' }));
    if (txs.length) upsertTx(txs);
    db.dedupe.hashes.push(...fresh.map((r) => r.hash));
    save('dedupe');

    // Importprofil speichern/aktualisieren
    const sig = headerSignature(parsed.headers);
    const existing = db.importProfiles.find((p) => p.id === profileId) ?? db.importProfiles.find((p) => p.signature === sig && p.accountId === acc);
    const prof = { id: existing?.id ?? newId(), name: existing?.name ?? `${accountName(db, acc)} – CSV`, accountId: acc, signature: sig, delimiter: parsed.delimiter, ...$state.snapshot(opts) };
    if (existing) Object.assign(existing, prof); else db.importProfiles.push(prof);
    save('importProfiles');

    // Kontostand aus der CSV übernehmen
    if (useBalance && balance && !db.balances.entries.some((e) => e.accountId === acc && e.date === balance.date && e.cents === balance.cents)) {
      db.balances.entries.push({ id: newId(), accountId: acc, date: balance.date, cents: balance.cents, source: 'csv' });
      save('balances');
    }

    // Wiederkehrende Zahlungen erkennen (vor dem Verwerfen der Rohdaten)
    const exclude = new Set([...db.settings.dismissedSuggestions, ...db.fixedCosts.map((f) => f.sourceKey).filter((k): k is string => !!k)]);
    const found = detectRecurring(rows.map((r) => ({ key: r.cpKey, date: r.raw.date, amount: r.raw.amount, categoryId: r.categoryId, label: r.label })), exclude);
    const byKey = new Map(db.suggestions.map((s) => [s.key + s.direction, s]));
    for (const s of found) byKey.set(s.key + s.direction, { ...s, accountId: acc });
    db.suggestions = [...byKey.values()];
    save('suggestions');

    result = { added: txs.length, dups, suggestions: found.length };
    discard();
    step = 'done';
  }

  function restart() { discard(); step = 'select'; }
</script>

<PageHeader title="CSV-Import" subtitle="Die Bankdatei wird nur auf diesem Gerät gelesen und nie hochgeladen oder gespeichert." />

{#if step === 'select'}
  {#if !db.accounts.filter((a) => !a.archived).length}
    <div class="card"><EmptyState icon="bank" title="Zuerst ein Konto anlegen" text="Buchungen werden immer einem Konto zugeordnet.">
      <button class="btn primary" onclick={() => (accOpen = true)}>Konto anlegen</button>
    </EmptyState></div>
  {:else}
    <div class="stack">
      <section class="card stack">
        <AccountSelect id="imp-acc" label="In welches Konto importieren?" bind:value={accountId} />
        <button class="btn ghost small" style="align-self: flex-start" onclick={() => (accOpen = true)}><Icon name="plus" size={16} /> Neues Konto</button>
      </section>
      <label
        class="drop card"
        class:dragging
        ondragover={(e) => { e.preventDefault(); dragging = true; }}
        ondragleave={() => (dragging = false)}
        ondrop={(e) => { e.preventDefault(); dragging = false; onFile(e.dataTransfer?.files?.[0]); }}
      >
        <Icon name="upload" size={32} />
        <strong>{busy ? 'Wird gelesen …' : 'CSV-Datei auswählen oder hierher ziehen'}</strong>
        <small class="muted">Kontoauszug-Export deiner Bank (CSV). Bekannte Formate werden automatisch erkannt.</small>
        <input type="file" accept=".csv,text/csv" class="sr-only" onchange={(e) => { const i = e.currentTarget; onFile(i.files?.[0]); i.value = ''; }} />
      </label>
      {#if error}<div class="notice error" role="alert">{error}</div>{/if}
      <div class="notice">
        <strong>Was gespeichert wird:</strong> Datum, Betrag, Konto, Kategorie und ein Label (aus deinen Regeln oder von dir) – verschlüsselt.
        <strong>Nicht gespeichert:</strong> Name der Gegenpartei, IBAN/BIC, Verwendungszweck, Mandatsreferenz.
      </div>
    </div>
  {/if}
{:else if step === 'map' && parsed}
  {#if error}<div class="notice error" role="alert" style="margin-bottom: var(--s-4)">{error}</div>{/if}
  <MappingStep {parsed} bind:opts onnext={buildPreview} oncancel={restart} />
{:else if step === 'preview'}
  <div class="stack">
    <section class="grid cols-3">
      <div class="card"><div class="card-title">Neue Buchungen</div><div class="kpi">{fresh.length}</div><div class="kpi-sub">{dups} Duplikate übersprungen</div></div>
      <div class="card"><div class="card-title">Unkategorisiert</div><div class="kpi">{uncategorized}</div><div class="kpi-sub">{errors.length ? `${errors.length} Zeilen nicht lesbar` : 'alle Zeilen gelesen'}</div></div>
      <div class="card"><div class="card-title">Summe neu</div><div class="kpi-sub">Eingänge <Amount cents={sumIn} /></div><div class="kpi-sub">Ausgänge <Amount cents={sumOut} /></div></div>
    </section>

    {#if errors.length}
      <details class="notice warn"><summary>{errors.length} Zeilen konnten nicht gelesen werden</summary>
        <ul>{#each errors.slice(0, 20) as e (e.line)}<li>Zeile {e.line}: {e.reason}</li>{/each}</ul>
      </details>
    {/if}

    <section class="card stack">
      <div class="row between">
        <h2>Vorschau – {fileName} → {accountName(db, accountId)}</h2>
        <button class="btn small" onclick={() => (step = 'map')}>Zuordnung ändern</button>
      </div>
      {#if balance}
        <label class="check"><input type="checkbox" bind:checked={useBalance} /> <span>Kontostand vom {formatDate(balance.date)} übernehmen: <strong><Amount cents={balance.cents} /></strong></span></label>
      {/if}
      {#if fresh.length}
        <label class="check"><input type="checkbox" bind:checked={onlyUncategorized} /> <span>Nur unkategorisierte zeigen</span></label>
        <ul class="list rows">
          {#each visible as r (r.hash)}
            <li class="irow">
              <div class="txt">
                <span class="num muted">{formatDate(r.raw.date)}</span>
                <span class="cp" title={r.raw.purpose}>{r.raw.counterparty || r.raw.purpose || '–'}</span>
                <small class="muted purpose">{r.raw.counterparty ? r.raw.purpose : ''}</small>
              </div>
              <Amount cents={r.raw.amount} class="amt" />
              <div class="ctl">
                <CategorySelect id="c-{r.hash}" compact label="Kategorie" value={r.categoryId} onchange={(v) => setCategory(r, v)} />
                <input aria-label="Label" placeholder="Label" bind:value={r.label} />
                <button class="btn ghost small" onclick={() => createRule(r)} title="Regel aus dieser Korrektur erstellen">Regel</button>
              </div>
            </li>
          {/each}
        </ul>
        {#if fresh.length > visible.length}<p class="muted">… und {fresh.length - visible.length} weitere (werden mit den Regeln kategorisiert und sind später in der Buchungsliste bearbeitbar).</p>{/if}
      {:else}
        <p class="muted">Alle Buchungen dieser Datei sind bereits vorhanden.</p>
      {/if}
      <p class="disclaimer">Gegenpartei und Verwendungszweck siehst du nur hier in der Vorschau – sie werden nicht gespeichert.</p>
      <div class="row">
        <button class="btn" onclick={restart}>Abbrechen</button>
        <button class="btn primary" onclick={commit} disabled={busy}>{fresh.length ? `${fresh.length} Buchungen importieren` : 'Abschließen'}</button>
      </div>
    </section>
  </div>
{:else if step === 'done'}
  <div class="card">
    <EmptyState icon="check" title="Import abgeschlossen" text="{result.added} Buchungen importiert, {result.dups} Duplikate übersprungen.">
      <a class="btn primary" href={href('/transactions')}>Buchungen ansehen</a>
      <button class="btn" onclick={restart}>Weitere Datei</button>
    </EmptyState>
    <div class="notice accent">Du kannst die CSV-Datei jetzt löschen.</div>
    {#if result.suggestions}
      <div class="notice" style="margin-top: var(--s-3)">{result.suggestions} wiederkehrende Zahlungen erkannt. <a href={href('/fixed')}>Als Fixkosten prüfen</a></div>
    {/if}
  </div>
{/if}

<AccountEditor bind:open={accOpen} account={null} />
<RuleEditor bind:open={ruleOpen} preset={rulePreset} onsaved={onRuleSaved} />

<style>
  .drop {
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--s-2); text-align: center;
    min-height: 180px; border: 2px dashed var(--border); cursor: pointer; color: var(--text-2);
  }
  .drop:hover, .drop.dragging { border-color: var(--accent); background: var(--accent-soft); color: var(--text); }
  .drop:focus-within { outline: 2px solid var(--accent); outline-offset: 2px; }
  .rows .irow { display: grid; grid-template-columns: 1fr auto; gap: var(--s-2) var(--s-3); padding: var(--s-3) 0; align-items: center; }
  .txt { display: flex; flex-direction: column; min-width: 0; }
  .cp { font-weight: 550; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .purpose { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ctl { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr 1fr auto; gap: var(--s-2); }
  @media (min-width: 1000px) {
    .rows .irow { grid-template-columns: minmax(0, 1.2fr) 120px minmax(0, 1.6fr); }
    .ctl { grid-column: auto; }
    :global(.irow .amt) { text-align: right; }
  }
</style>
