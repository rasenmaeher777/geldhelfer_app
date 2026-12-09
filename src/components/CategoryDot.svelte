<script lang="ts">
  import { db } from '../lib/session.svelte';
  import { categoryById } from '../lib/lookup';
  let { id }: { id: string | null } = $props();
  const c = $derived(categoryById(db, id));
</script>

<span class="chip"><span class="dot" style:background={c?.color ?? 'var(--text-3)'}></span>{c?.name ?? 'Unkategorisiert'}</span>
