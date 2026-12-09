<script lang="ts">
  import PageHeader from '../components/PageHeader.svelte';
  import LinkGrid from '../components/LinkGrid.svelte';
</script>

<PageHeader title="Mehr" />
<LinkGrid items={[
  { path: '/import', label: 'CSV-Import', icon: 'upload', text: 'Kontoauszug lokal einlesen – die Datei verlässt nie dein Gerät' },
  { path: '/knowledge', label: 'Wissen', icon: 'book', text: 'Anlageformen, Grundprinzipien, Steuern' },
  { path: '/settings', label: 'Einstellungen', icon: 'settings', text: 'Tresor, Darstellung, Kategorien, Regeln, Backup' },
  { path: '/living', label: 'Lebenshaltungskosten', icon: 'living', text: 'Herleitung je Kategorie' },
]} />
