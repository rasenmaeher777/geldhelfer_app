<script lang="ts">
  import { onDestroy } from 'svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import Icon from '../components/Icon.svelte';
  import Amount from '../components/Amount.svelte';
  import AccountSelect from '../components/AccountSelect.svelte';
  import CategorySelect from '../components/CategorySelect.svelte';
  import EmptyState from '../components/EmptyState.svelte';
  import InfoTip from '../components/InfoTip.svelte';
  import PageIntro from '../components/PageIntro.svelte';
  import MappingStep from './import/MappingStep.svelte';
  import AccountEditor from './wealth/AccountEditor.svelte';
  import RuleEditor from './settings/RuleEditor.svelte';
  import { allTx, db, deleteTx, mac, save, upsertTx } from '../lib/session.svelte';
  import { CsvError, parseCsvBytes, type ParsedCsv } from '../lib/csv/parser';
  import { detectMapping, detectNumberFormat, guessDateFormat, headerSignature } from '../lib/csv/detect';
  import { findProfile } from '../lib/csv/profiles';
  import { categorize, counterpartyMessage, dedupeMessages, extractRows, findMisscaled, latestBalance, type MappingOptions, type RawRow, type RowError } from '../lib/csv/importer';
  import { detectRecurring } from '../lib/csv/recurring';
  import { matchRule } from '../lib/csv/rules';
  import { formatDate } from '../lib/dates';
  import { NUMBER_FORMATS, formatCents } from '../lib/money';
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
  let result = $state({ added: 0, dups: 0, suggestions: 0, replaced: 0 });
  /** Früher mit falschem Zahlformat importierte Buchungen (Betrag 100-fach) */
  let legacyIds: string[] = $state([]);
  let replaceLegacy = $state(true);
  let formatAdjusted = $state(false);

  const fresh = $derived(rows.filter((r) => !r.dup));
  const dups = $derived(rows.length - fresh.length);
  const uncategorized = $derived(fresh.filter((r) => !r.categoryId).length);
  const sumIn = $derived(fresh.filter((r) => r.raw.amount > 0).reduce((s, r) => s + r.raw.amount, 0));
  const sumOut = $derived(fresh.filter((r) => r.raw.amount < 0).reduce((s, r) => s + r.raw.amount, 0));
  const balance = $derived(rows.length ? latestBalance(rows.map((r) => r.raw)) : null);
  const amountSamples = $derived(fresh.length ? fresh : rows);
  const checkRows = $derived.by(() => {
    // Typische Beispiele: eine kleine Ausgabe, eine große Buchung, ein Eingang
    const list = amountSamples.map((r) => r.raw);
    const picks = [list.find((r) => r.amount < 0 && Math.abs(r.amount) < 10000), list.find((r) => r.amount > 0), list.reduce<RawRow | undefined>((m, r) => (!m || Math.abs(r.amount) > Math.abs(m.amount) ? r : m), undefined)];
    const out: RawRow[] = [];
    for (const p of picks) if (p && !out.includes(p)) out.push(p);
    return out;
  });
  const visible = $derived((onlyUncategorized ? fresh.filter((r) => !r.categoryId) : fresh).slice(0, 300));

  /** Rohdaten (Gegenpartei, Verwendungszweck) aus dem Speicher entfernen. */
  function discard() {
    parsed = null; rows = []; errors = []; fileName = ''; profileId = null; error = ''; legacyIds = []; formatAdjusted = false;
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
        // Gespeichertes Profil passt nicht zu Cent-Beträgen (z. B. "-254")? Dann Format korrigieren.
        const amountCol = prof.mapping.amount ?? prof.mapping.debit ?? prof.mapping.credit;
        const detected = detectNumberFormat(p.rows.slice(0, 30).map((r) => (amountCol != null ? r[amountCol] ?? '' : '')));
        if (detected === 'cents' && prof.numberFormat !== 'cents') { opts.numberFormat = 'cents'; formatAdjusted = true; }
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
      const acc = accountId;
      legacyIds = findMisscaled(rows.filter((r) => !r.dup).map((r) => r.raw), allTx().filter((t) => t.accountId === acc));
      replaceLegacy = true;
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
    const replaced = replaceLegacy ? legacyIds.length : 0;
    if (replaced) deleteTx(new Set(legacyIds));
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

    result = { added: txs.length, dups, suggestions: found.length, replaced };
    discard();
    step = 'done';
  }

  function restart() { discard(); step = 'select'; }
</script>

<PageHeader title="Kontoauszug importieren" eyebrow="Was ist passiert?" info="csv" subtitle="Hol deine vergangenen Buchungen in die App – die Datei wird nur auf diesem Gerät gelesen." />

<ol class="stepper" aria-label="Fortschritt">
  {#each [['select', 'Datei wählen'], ['map', 'Spalten prüfen'], ['preview', 'Kontrollieren & einsortieren'], ['done', 'Fertig']] as [k, l], i (k)}
    {@const order = ['select', 'map', 'preview', 'done']}
    <li class:active={step === k} class:past={order.indexOf(step) > i}><span class="n">{order.indexOf(step) > i ? '✓' : i + 1}</span><span class="l">{l}</span></li>
  {/each}
</ol>

{#if step === 'select'}
  {#if !db.accounts.filter((a) => !a.archived).length}
    <div class="card"><EmptyState icon="bank" title="Zuerst ein Konto anlegen" text="Buchungen gehören immer zu einem Konto – z. B. deinem Girokonto. Lege es einmal an, dann kannst du importieren.">
      <button class="btn primary" onclick={() => (accOpen = true)}>Konto anlegen</button>
    </EmptyState></div>
  {:else}
    <PageIntro id="import" title="So funktioniert der Import" icon="upload" steps={[
      'Im Online-Banking deiner Bank die Umsätze als CSV-Datei herunterladen (meist „Umsätze“ → „Exportieren“).',
      'Unten das passende Konto wählen und die Datei hineinziehen.',
      'Prüfen, ob die Beträge richtig erkannt wurden – dann Kategorien kontrollieren und importieren.',
    ]}>
      <p>Die App liest nur <strong>vergangene</strong> Buchungen. Je mehr Monate du importierst, desto besser werden Rückblick, Durchschnittswerte und Prognosen. Ideal sind die letzten 6–12 Monate.</p>
    </PageIntro>
    <div class="stack">
      <section class="card stack">
        <AccountSelect id="imp-acc" label="1. In welches Konto importieren?" bind:value={accountId} />
        <button class="btn ghost small" style="align-self: flex-start" onclick={() => (accOpen = true)}><Icon name="plus" size={16} /> Neues Konto</button>
      </section>
      <label
        class="drop card"
        class:dragging
        ondragover={(e) => { e.preventDefault(); dragging = true; }}
        ondragleave={() => (dragging = false)}
        ondrop={(e) => { e.preventDefault(); dragging = false; onFile(e.dataTransfer?.files?.[0]); }}
      >
        <span class="tile-ic blue"><Icon name="upload" size={26} /></span>
        <strong>{busy ? 'Wird gelesen …' : '2. CSV-Datei auswählen oder hierher ziehen'}</strong>
        <small class="muted">Kontoauszug-Export deiner Bank. Bekannte Formate werden automatisch erkannt.</small>
        <input type="file" accept=".csv,text/csv" class="sr-only" onchange={(e) => { const i = e.currentTarget; onFile(i.files?.[0]); i.value = ''; }} />
      </label>
      {#if error}<div class="notice error" role="alert">{error}</div>{/if}
      <div class="notice good">
        <strong>Was gespeichert wird:</strong> Datum, Betrag, Konto, Kategorie und ein kurzes Label – verschlüsselt.
        <strong>Nicht gespeichert:</strong> Name der Gegenpartei, IBAN/BIC, Verwendungszweck, Mandatsreferenz.
      </div>
    </div>
  {/if}
{:else if step === 'map' && parsed}
  {#if error}<div class="notice error" role="alert" style="margin-bottom: var(--s-4)">{error}</div>{/if}
  <MappingStep {parsed} bind:opts onnext={buildPreview} oncancel={restart} />
{:else if step === 'preview'}
  <div class="stack">
    <section class="card check-card" class:warned={formatAdjusted}>
      <div class="row between">
        <h2 class="m0">Stimmen die Beträge?<InfoTip id="zahlformat" /></h2>
        <label class="field nf"><span class="sr-only">Zahlformat</span>
          <select value={opts.numberFormat} onchange={(e) => { opts.numberFormat = (e.currentTarget as HTMLSelectElement).value as typeof opts.numberFormat; formatAdjusted = false; buildPreview(); }}>
            {#each NUMBER_FORMATS as f (f.value)}<option value={f.value}>{f.label}</option>{/each}
          </select>
        </label>
      </div>
      {#if formatAdjusted}<div class="notice warn">Deine Datei enthält Beträge ohne Komma (z. B. „-254“). Die App liest sie jetzt als <strong>Cent</strong>: -254 = −2,54 €.</div>{/if}
      <p class="muted m0">Vergleiche, wie der Betrag in der Datei steht und was die App daraus macht. Stimmt etwas nicht, ändere oben das Zahlformat.</p>
      <div class="checks">
        {#each checkRows as r (r.line)}
          <div class="chk">
            <span class="lbl">In der Datei</span><code>{r.amountRaw || '–'}</code>
            <span class="arrow" aria-hidden="true">→</span>
            <span class="lbl">Erkannt</span><strong class:negative={r.amount < 0} class:positive={r.amount > 0}>{formatCents(r.amount)}</strong>
          </div>
        {/each}
      </div>
    </section>

    {#if legacyIds.length}
      <section class="card stack legacy">
        <h2 class="m0">Falsch eingelesene Buchungen gefunden</h2>
        <p class="m0">{legacyIds.length} bereits gespeicherte Buchungen dieses Kontos haben am selben Tag den <strong>100-fachen Betrag</strong> – vermutlich aus einem früheren Import mit falschem Zahlformat (z. B. 254 € statt 2,54 €).</p>
        <label class="check"><input type="checkbox" bind:checked={replaceLegacy} /> <span>Die {legacyIds.length} falschen Buchungen beim Import durch die richtigen ersetzen</span></label>
      </section>
    {/if}

    <section class="grid cols-3">
      <div class="card blue-top"><div class="card-title">Neue Buchungen</div><div class="kpi">{fresh.length}</div><div class="kpi-sub">{dups} schon vorhanden (übersprungen)<InfoTip id="duplikat" size="sm" /></div></div>
      <div class="card" class:accent-top={uncategorized > 0} class:green-top={!uncategorized}><div class="card-title">Ohne Kategorie</div><div class="kpi">{uncategorized}</div><div class="kpi-sub">{errors.length ? `${errors.length} Zeilen nicht lesbar` : 'alle Zeilen gelesen'}</div></div>
      <div class="card violet-top"><div class="card-title">Summe der neuen Buchungen</div><div class="kpi-sub">Eingänge <Amount cents={sumIn} /></div><div class="kpi-sub">Ausgänge <Amount cents={sumOut} /></div></div>
    </section>

    {#if errors.length}
      <details class="notice warn"><summary>{errors.length} Zeilen konnten nicht gelesen werden</summary>
        <ul>{#each errors.slice(0, 20) as e (e.line)}<li>Zeile {e.line}: {e.reason}</li>{/each}</ul>
      </details>
    {/if}

    <section class="card stack">
      <div class="row between">
        <h2 class="m0">Kategorien prüfen<InfoTip id="kategorie" /></h2>
        <button class="btn small" onclick={() => (step = 'map')}>Spalten ändern</button>
      </div>
      <p class="muted m0">{fileName} → {accountName(db, accountId)}. Ordne Buchungen ohne Kategorie zu. Tipp: Mit „Regel“ merkt sich die App die Zuordnung für künftige Importe.<InfoTip id="regel" size="sm" /></p>
      {#if balance}
        <label class="check"><input type="checkbox" bind:checked={useBalance} /> <span>Kontostand vom {formatDate(balance.date)} übernehmen: <strong><Amount cents={balance.cents} /></strong></span></label>
      {/if}
      {#if fresh.length}
        <label class="check"><input type="checkbox" bind:checked={onlyUncategorized} /> <span>Nur Buchungen ohne Kategorie zeigen</span></label>
        <ul class="list rows">
          {#each visible as r (r.hash)}
            <li class="irow" class:uncat={!r.categoryId}>
              <div class="txt">
                <span class="num muted">{formatDate(r.raw.date)}</span>
                <span class="cp" title={r.raw.purpose}>{r.raw.counterparty || r.raw.purpose || '–'}</span>
                <small class="muted purpose">{r.raw.counterparty ? r.raw.purpose : ''}</small>
              </div>
              <Amount cents={r.raw.amount} class="amt" />
              <div class="ctl">
                <CategorySelect id="c-{r.hash}" compact label="Kategorie" value={r.categoryId} onchange={(v) => setCategory(r, v)} />
                <input aria-label="Label" placeholder="Label (z. B. Supermarkt)" bind:value={r.label} />
                <button class="btn ghost small" onclick={() => createRule(r)} title="Regel aus dieser Korrektur erstellen">Regel</button>
              </div>
            </li>
          {/each}
        </ul>
        {#if fresh.length > visible.length}<p class="muted">… und {fresh.length - visible.length} weitere (werden mit den Regeln kategorisiert und sind später unter „Buchungen“ bearbeitbar).</p>{/if}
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
  <div class="card stack">
    <EmptyState icon="check" title="Import abgeschlossen" text="{result.added} Buchungen importiert, {result.dups} schon vorhandene übersprungen{result.replaced ? `, ${result.replaced} falsch eingelesene ersetzt` : ''}.">
      <a class="btn primary" href={href('/review')}>Monatsrückblick ansehen</a>
      <a class="btn" href={href('/transactions')}>Buchungen ansehen</a>
      <button class="btn ghost" onclick={restart}>Weitere Datei</button>
    </EmptyState>
    <div class="notice good">Du kannst die CSV-Datei jetzt löschen – die App braucht sie nicht mehr.</div>
    {#if result.suggestions}
      <div class="notice info">{result.suggestions} regelmäßige Zahlungen erkannt (z. B. Miete, Abos). <a href={href('/fixed')}>Jetzt als Fixkosten bestätigen</a> – dann werden Prognose und Lebenshaltungskosten genauer.</div>
    {/if}
  </div>
{/if}

<AccountEditor bind:open={accOpen} account={null} />
<RuleEditor bind:open={ruleOpen} preset={rulePreset} onsaved={onRuleSaved} />

<style>
  .stepper { list-style: none; padding: 0; margin: 0 0 var(--s-5); display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--s-2); counter-reset: s; }
  .stepper li { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 12px; background: var(--surface); border: 1px solid var(--border); color: var(--text-3); font-size: 0.85rem; font-weight: 550; min-width: 0; }
  .stepper .n { width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; background: var(--surface-2); flex: none; font-weight: 700; font-size: 0.78rem; }
  .stepper .l { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .stepper li.active { border-color: var(--accent); background: var(--accent-soft); color: var(--text); }
  .stepper li.active .n { background: var(--accent); color: var(--on-accent); }
  .stepper li.past { color: var(--positive); }
  .stepper li.past .n { background: var(--positive); color: #fff; }
  @media (max-width: 640px) { .stepper .l { display: none; } .stepper li { justify-content: center; } .stepper li.active .l { display: inline; } .stepper li.active { grid-column: span 1; } }
  .check-card { border: 2px solid var(--info); display: flex; flex-direction: column; gap: var(--s-3); }
  .check-card.warned { border-color: var(--warning); }
  .nf { min-width: 240px; }
  .checks { display: grid; gap: var(--s-2); grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
  .chk { display: grid; grid-template-columns: auto 1fr; grid-template-rows: auto auto; align-items: center; gap: 2px 10px; background: var(--surface-2); border-radius: 10px; padding: 10px 14px; position: relative; }
  .chk .lbl { font-size: 0.72rem; color: var(--text-3); text-transform: uppercase; letter-spacing: 0.04em; font-weight: 650; }
  .chk code { font-family: ui-monospace, Menlo, monospace; font-size: 1rem; }
  .chk strong { font-size: 1.05rem; font-variant-numeric: tabular-nums; }
  .chk .arrow { display: none; }
  .legacy { border-left: 4px solid var(--warning); background: var(--warning-soft); }
  .irow.uncat { background: linear-gradient(90deg, var(--accent-soft), transparent 40%); }
  .drop {
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--s-2); text-align: center;
    min-height: 180px; border: 2px dashed var(--border); cursor: pointer; color: var(--text-2);
  }
  .drop:hover, .drop.dragging { border-color: var(--info); background: var(--info-soft); color: var(--text); }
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
