<script lang="ts">
  import { db } from '../lib/session.svelte';
  import { categoryById } from '../lib/lookup';
  let { id, wrap = false }: { id: string | null; wrap?: boolean } = $props();
  const c = $derived(categoryById(db, id));
</script>

<span class="chip" class:wrap><span class="dot" style:background={c?.color ?? 'var(--text-3)'}></span>{c?.name ?? 'Unkategorisiert'}</span>
