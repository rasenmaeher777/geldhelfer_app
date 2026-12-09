<script lang="ts">
  import type { Snippet } from 'svelte';
  /**
   * Waagerecht scrollbarer Tabellenbereich. Damit auch Tastaturnutzer:innen scrollen können,
   * ist er fokussierbar und als benannte Region ausgezeichnet (WCAG 2.1.1, axe „scrollable-region-focusable“).
   */
  let { label, class: cls = '', children }: { label: string; class?: string; children: Snippet } = $props();
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -- Scrollbereich muss per Tastatur erreichbar sein -->
<div class="table-wrap {cls}" tabindex="0" role="region" aria-label={label}>{@render children()}</div>
