<script lang="ts">
  import PageHeader from '../components/PageHeader.svelte';
  import LinkGrid from '../components/LinkGrid.svelte';
</script>

<PageHeader title="Mehr" />
<LinkGrid items={[
  { path: '/import', label: 'Kontoauszug importieren', icon: 'upload', text: 'CSV-Datei der Bank lokal einlesen' },
  { path: '/transactions', label: 'Buchungen', icon: 'list', text: 'Alle Ein- und Ausgaben je Monat' },
  { path: '/knowledge', label: 'Wissen', icon: 'book', text: 'Finanzwissen einfach erklärt' },
  { path: '/settings', label: 'Einstellungen', icon: 'settings', text: 'Tresor, Darstellung, Kategorien, Regeln, Backup' },
]} />
