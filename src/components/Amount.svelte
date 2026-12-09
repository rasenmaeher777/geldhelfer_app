<script lang="ts">
  import { formatCents } from '../lib/money';
  let { cents, whole = false, signed = false, colored = true, class: cls = '' }:
    { cents: number; whole?: boolean; signed?: boolean; colored?: boolean; class?: string } = $props();
</script>

<span class="amount {cls}" class:positive={colored && cents > 0}>{formatCents(cents, { whole, signed })}</span>
