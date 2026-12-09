<script lang="ts">
  let { size = 40 }: { size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
  <rect width="512" height="512" rx="112" fill="#111111" />
  <circle cx="256" cy="256" r="150" fill="#F59E0B" />
  <path d="M309 203A75 75 0 1 0 331 256H266" fill="none" stroke="#111111" stroke-width="34" stroke-linecap="round" stroke-linejoin="round" />
</svg>
