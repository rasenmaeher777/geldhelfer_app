<script lang="ts">
  import { db, save } from '../../lib/session.svelte';
  import AllocationEditor from '../wealth/AllocationEditor.svelte';
</script>

<section class="card stack">
  <h2>Berechnungsparameter</h2>
  <div class="form-grid">
    <label class="field"><span>Betrachtungszeitraum: {db.settings.monthsWindow} volle Monate</span>
      <input type="range" min="3" max="12" bind:value={db.settings.monthsWindow} onchange={() => save('settings')} />
    </label>
    <label class="field"><span>Notgroschen: {db.settings.emergencyFactor} × Lebenshaltung</span>
      <input type="range" min="3" max="6" bind:value={db.settings.emergencyFactor} onchange={() => save('settings')} />
    </label>
    <label class="field"><span>Kirchensteuer (für Steuer-Schätzungen)</span>
      <select bind:value={db.settings.churchTaxRate} onchange={() => save('settings')}>
        <option value={0}>keine</option><option value={0.08}>8 % (BY, BW)</option><option value={0.09}>9 % (übrige Länder)</option>
      </select>
    </label>
    <label class="check"><input type="checkbox" bind:checked={db.settings.jointAssessment} onchange={() => save('settings')} /> <span>Zusammenveranlagung (Sparerpauschbetrag 2.000 €)</span></label>
  </div>
  <h3>Zielaufteilung des Depots</h3>
  <AllocationEditor />
</section>
