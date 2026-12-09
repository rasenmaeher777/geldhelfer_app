<script lang="ts" module>
  import {
    ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController, Filler, Legend,
    LinearScale, LineController, LineElement, PointElement, Tooltip, type ChartConfiguration,
  } from 'chart.js';
  import { Flow, SankeyController } from 'chartjs-chart-sankey';

  Chart.register(
    ArcElement, BarController, BarElement, CategoryScale, DoughnutController, Filler, Legend,
    LinearScale, LineController, LineElement, PointElement, Tooltip, SankeyController, Flow,
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export type AnyChartConfig = ChartConfiguration<any, any, any>;

  export interface ChartTheme {
    text: string; text2: string; text3: string; border: string; surface: string; surface2: string;
    accent: string; accentStrong: string; positive: string; negative: string; font: string;
  }
</script>

<script lang="ts">
  import { onDestroy } from 'svelte';
  import { cssVar, theme } from '../lib/theme.svelte';

  let { build, height = 280, label }: { build: (t: ChartTheme) => AnyChartConfig; height?: number; label: string } = $props();

  let canvas: HTMLCanvasElement | undefined = $state();
  let chart: Chart | null = null;

  function readTheme(): ChartTheme {
    return {
      text: cssVar('--text'), text2: cssVar('--text-2'), text3: cssVar('--text-3'), border: cssVar('--border'),
      surface: cssVar('--surface'), surface2: cssVar('--surface-2'), accent: cssVar('--accent'), accentStrong: cssVar('--accent-strong'),
      positive: cssVar('--positive'), negative: cssVar('--negative'), font: cssVar('--font'),
    };
  }

  $effect(() => {
    void theme.dark; void theme.choice;
    if (!canvas) return;
    const t = readTheme();
    const cfg = build(t);
    Chart.defaults.color = t.text2;
    Chart.defaults.borderColor = t.border;
    Chart.defaults.font.family = t.font;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    cfg.options = { responsive: true, maintainAspectRatio: false, animation: reduce ? false : { duration: 200 }, ...(cfg.options ?? {}) };
    chart?.destroy();
    chart = new Chart(canvas, cfg);
  });

  onDestroy(() => chart?.destroy());
</script>

<div class="chart" style:height="{height}px" role="img" aria-label={label}>
  <canvas bind:this={canvas} aria-hidden="true"></canvas>
</div>

<style>
  .chart { position: relative; width: 100%; }
</style>
