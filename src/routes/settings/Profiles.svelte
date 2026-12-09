<script lang="ts">
  import PageHeader from '../../components/PageHeader.svelte';
  import EmptyState from '../../components/EmptyState.svelte';
  import Icon from '../../components/Icon.svelte';
  import BackLink from './BackLink.svelte';
  import { db, save } from '../../lib/session.svelte';
  import { accountName } from '../../lib/lookup';

  function remove(id: string) {
    db.importProfiles = db.importProfiles.filter((p) => p.id !== id);
    save('importProfiles');
  }
</script>

<BackLink />
<PageHeader title="Importprofile" subtitle="Gespeicherte Spaltenzuordnungen. Beim nächsten Import mit gleicher Kopfzeile werden sie automatisch angewendet." />

{#if !db.importProfiles.length}
  <div class="card"><EmptyState icon="upload" title="Noch keine Importprofile" text="Ein Profil entsteht automatisch beim ersten CSV-Import eines Kontos." /></div>
{:else}
  <div class="card">
    <ul class="list">
      {#each db.importProfiles as p (p.id)}
        <li class="row between prof">
          <div class="grow">
            <input class="name" bind:value={p.name} onchange={() => save('importProfiles')} aria-label="Name des Importprofils" />
            <small class="muted">Konto: {accountName(db, p.accountId)} · Trennzeichen „{p.delimiter === '\t' ? 'Tab' : p.delimiter}“ · {p.dateFormat.replace('DD', 'TT').replace('YYYY', 'JJJJ').replace('YY', 'JJ')} · Zahlen {p.numberFormat === 'de' ? '1.234,56' : p.numberFormat === 'en' ? '1,234.56' : 'in Cent'}{#if p.invertSign} · Vorzeichen umgekehrt{/if}</small>
          </div>
          <button class="btn ghost icon" aria-label="Profil {p.name} löschen" onclick={() => remove(p.id)}><Icon name="trash" size={18} /></button>
        </li>
      {/each}
    </ul>
  </div>
{/if}

<style>
  .prof { padding: var(--s-3) 0; flex-wrap: nowrap; }
  .name { border-color: transparent !important; padding-left: 0 !important; font-weight: 600; background: transparent !important; }
  .name:focus { border-color: var(--accent) !important; padding-left: 12px !important; }
</style>
