<script lang="ts">
  import PageHeader from '../components/PageHeader.svelte';
  import LinkGrid from '../components/LinkGrid.svelte';
</script>

<PageHeader title="Planen" subtitle="Budget, Fixkosten, Prognosen und Ziele" />
<LinkGrid items={[
  { path: '/budget', label: 'Budget', icon: 'budget', text: 'Limits je Kategorie, Sparquote, Geldfluss' },
  { path: '/fixed', label: 'Fixkosten & Verträge', icon: 'repeat', text: 'Wiederkehrende Ausgaben und Einnahmen' },
  { path: '/forecast', label: 'Prognose', icon: 'trending', text: 'Kontostand bis Monatsende und 12 Monate' },
  { path: '/goals', label: 'Sparziele', icon: 'target', text: 'Töpfe, Monatsraten, Notgroschen' },
  { path: '/living', label: 'Lebenshaltungskosten', icon: 'living', text: 'Herleitung je Kategorie' },
  { path: '/simulations', label: 'Simulationen', icon: 'calculator', text: 'Sparplan, Entnahme, Zinsen, Vorabpauschale' },
]} />
