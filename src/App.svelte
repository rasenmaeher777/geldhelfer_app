<script lang="ts">
  import { onMount, type Component } from 'svelte';
  import Layout from './components/Layout.svelte';
  import Toasts from './components/Toasts.svelte';
  import UpdateBanner from './components/UpdateBanner.svelte';
  import Login from './routes/auth/Login.svelte';
  import VaultSetup from './routes/auth/VaultSetup.svelte';
  import VaultUnlock from './routes/auth/VaultUnlock.svelte';
  import StatusScreen from './routes/auth/StatusScreen.svelte';
  import { app, startSession } from './lib/session.svelte';
  import { initRouter, route } from './lib/router.svelte';
  import { loadMarket } from './lib/market.svelte';

  type Loader = () => Promise<{ default: Component }>;
  const ROUTES: Record<string, Loader> = {
    dashboard: () => import('./routes/Dashboard.svelte'),
    review: () => import('./routes/Review.svelte'),
    transactions: () => import('./routes/Transactions.svelte'),
    import: () => import('./routes/Import.svelte'),
    fixed: () => import('./routes/FixedCosts.svelte'),
    budget: () => import('./routes/Budget.svelte'),
    forecast: () => import('./routes/Forecast.svelte'),
    goals: () => import('./routes/Goals.svelte'),
    wealth: () => import('./routes/Wealth.svelte'),
    simulations: () => import('./routes/Simulations.svelte'),
    knowledge: () => import('./routes/Knowledge.svelte'),
    settings: () => import('./routes/Settings.svelte'),
    living: () => import('./routes/LivingCosts.svelte'),
    plan: () => import('./routes/PlanHub.svelte'),
    more: () => import('./routes/More.svelte'),
  };

  const loader = $derived(ROUTES[route.parts[0] ?? 'dashboard'] ?? ROUTES.dashboard!);

  onMount(() => {
    const stop = initRouter();
    startSession();
    loadMarket();
    return stop;
  });
</script>

<UpdateBanner />

{#if app.phase === 'signedOut'}
  <Login />
{:else if app.phase === 'setup'}
  <VaultSetup />
{:else if app.phase === 'locked'}
  <VaultUnlock />
{:else if app.phase === 'unlocked'}
  <Layout>
    {#await loader()}
      <div class="stack" aria-busy="true">
        <div class="skeleton" style="height: 36px; width: 40%"></div>
        <div class="grid cols-3">
          <div class="skeleton" style="height: 140px"></div>
          <div class="skeleton" style="height: 140px"></div>
          <div class="skeleton" style="height: 140px"></div>
        </div>
      </div>
    {:then mod}
      {@const Page = mod.default}
      <Page />
    {:catch}
      <div class="notice error" role="alert">Diese Seite konnte nicht geladen werden. Bist du offline? Lade die App neu, sobald du wieder verbunden bist.</div>
    {/await}
  </Layout>
{:else}
  <StatusScreen />
{/if}

<Toasts />
