<script lang="ts">
  import { onMount } from 'svelte'
  import { app } from './lib/state/app.svelte'
  import AppHeader from './lib/components/layout/AppHeader.svelte'
  import TableView from './lib/components/table/TableView.svelte'
  import DisciplineView from './lib/components/discipline/DisciplineView.svelte'
  import HoursView from './lib/components/hours/HoursView.svelte'
  import ErrorBanner from './lib/components/ui/ErrorBanner.svelte'

  onMount(() => {
    app.init()
  })

  $effect(() => {
    app.syncUrl()
  })
</script>

<div class="app-shell">
  <AppHeader />

  <main class="app-main">
    {#if app.clientsError}
      <div class="global-error">
        <ErrorBanner
          message={app.clientsError}
          onRetry={() => app.loadClients(true)}
        />
      </div>
    {/if}

    {#if app.view === 'table'}
      <TableView />
    {:else if app.view === 'hours'}
      <HoursView />
    {:else}
      <DisciplineView />
    {/if}
  </main>

  <footer class="app-footer">
    <span>Расписание Колледжа инновационных технологий экономики и коммерции</span>
    <a href="https://app.omsktec.ru" target="_blank" rel="noreferrer">
      app.omsktec.ru
    </a>
  </footer>
</div>

<style>
  .global-error {
    max-width: 1100px;
    margin: 0 auto 16px;
  }

  .app-footer {
    width: min(1440px, 100%);
    margin: 0 auto;
    padding: 0 24px 28px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    font-size: 11px;
    color: var(--text-faint);
  }

  .app-footer a {
    color: var(--text-muted);
    text-decoration: none;
  }

  .app-footer a:hover {
    color: var(--primary);
  }

  @media (max-width: 720px) {
    .app-footer {
      padding: 0 12px 22px;
    }
  }
</style>
