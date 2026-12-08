<script lang="ts">
  import { app } from '../../state/app.svelte'
  import Icon from '../ui/Icon.svelte'
  import ThemeToggle from '../ui/ThemeToggle.svelte'
</script>

<header class="app-header">
  <div class="header-inner">
    <div class="brand">
      <div class="brand-icon"><Icon name="calendar" size={22} /></div>
      <div class="brand-text">
        <h1>Расписание</h1>
        <p>Колледж инновационных технологий экономики и коммерции</p>
      </div>
    </div>

    <nav class="tabs" aria-label="Разделы расписания">
      <button
        type="button"
        class="tab"
        class:active={app.view === 'table'}
        aria-current={app.view === 'table' ? 'page' : undefined}
        onclick={() => app.setView('table')}
      >
        <Icon name="table" size={17} />
        <span>Сетка</span>
      </button>
      <button
        type="button"
        class="tab"
        class:active={app.view === 'discipline'}
        aria-current={app.view === 'discipline' ? 'page' : undefined}
        onclick={() => app.setView('discipline')}
      >
        <Icon name="book" size={17} />
        <span class="label-full">По дисциплине</span>
        <span class="label-short">Дисциплины</span>
      </button>
      <button
        type="button"
        class="tab"
        class:active={app.view === 'hours'}
        aria-current={app.view === 'hours' ? 'page' : undefined}
        onclick={() => app.setView('hours')}
      >
        <Icon name="calculator" size={17} />
        <span class="label-full">Учет часов</span>
        <span class="label-short">Часы</span>
      </button>
    </nav>

    <div class="header-actions">
      <ThemeToggle />
    </div>
  </div>
</header>

<style>
  .app-header {
    position: sticky;
    top: 0;
    z-index: 50;
    border-bottom: 1px solid var(--border);
    background: var(--header-bg);
    backdrop-filter: blur(14px);
  }

  .header-inner {
    width: min(1440px, 100%);
    min-height: 68px;
    margin: 0 auto;
    padding: 10px 24px;
    display: flex;
    align-items: center;
    gap: 20px;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 11px;
    min-width: 0;
    flex-shrink: 0;
  }

  .brand-icon {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 13px;
    color: #fff;
    background: linear-gradient(135deg, var(--primary), #7c3aed);
    box-shadow: 0 8px 18px color-mix(in srgb, var(--primary) 30%, transparent);
  }

  .brand-text h1 {
    margin: 0;
    font-size: 18px;
    font-weight: 800;
    letter-spacing: -0.02em;
    line-height: 1.15;
  }

  .brand-text p {
    margin: 2px 0 0;
    font-size: 12px;
    color: var(--text-muted);
    white-space: nowrap;
  }

  .tabs {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: var(--surface-2);
    margin-left: auto;
  }

  .tab {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 34px;
    padding: 0 13px;
    border: 0;
    border-radius: 9px;
    background: transparent;
    color: var(--text-muted);
    font-size: 13px;
    font-weight: 650;
    white-space: nowrap;
    transition:
      background-color 140ms ease,
      color 140ms ease,
      box-shadow 140ms ease;
  }

  .tab:hover {
    color: var(--text);
  }

  .tab.active {
    background: var(--surface);
    color: var(--primary-text);
    box-shadow: var(--shadow-sm);
  }

  .label-short {
    display: none;
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }

  @media (max-width: 860px) {
    .header-inner {
      flex-wrap: wrap;
      gap: 10px;
      padding: 10px 16px;
    }

    .tabs {
      order: 3;
      width: 100%;
      margin-left: 0;
    }

    .tab {
      flex: 1;
      justify-content: center;
    }

    .header-actions {
      margin-left: auto;
    }
  }

  @media (max-width: 420px) {
    .brand-text p {
      display: none;
    }

    .brand-text h1 {
      font-size: 17px;
    }

    .tab {
      padding: 0 7px;
      font-size: 12px;
      gap: 5px;
    }

    .label-full {
      display: none;
    }

    .label-short {
      display: inline;
    }
  }
</style>
