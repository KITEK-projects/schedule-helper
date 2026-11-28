<script lang="ts">
  import { app } from '../../state/app.svelte'
  import {
    tableOrdinals,
    tableSchedule,
  } from '../../state/queries.svelte'
  import { getMonthWeeks } from '../../domain/academic'
  import {
    buildSlotMap,
    filterEntriesByMonth,
    groupEntriesForDisplay,
    uniqueSorted,
    type DisplayEntry,
  } from '../../domain/schedule'
  import {
    buildOrdinalIndex,
    emptyOrdinalIndex,
    getOrdinal,
  } from '../../domain/ordinals'
  import { formatClasses, formatUpdated } from '../../domain/format'
  import ClientCombobox from '../search/ClientCombobox.svelte'
  import MonthNav from './MonthNav.svelte'
  import WeekTable from './WeekTable.svelte'
  import EntryDetailModal from './EntryDetailModal.svelte'
  import Badge from '../ui/Badge.svelte'
  import Button from '../ui/Button.svelte'
  import IconButton from '../ui/IconButton.svelte'
  import Icon from '../ui/Icon.svelte'
  import ErrorBanner from '../ui/ErrorBanner.svelte'
  import EmptyState from '../ui/EmptyState.svelte'
  import Skeleton from '../ui/Skeleton.svelte'

  const client = $derived(app.tableClient)
  const year = $derived(app.monthAcademicYear)

  const monthEntries = $derived.by(() => {
    if (!client || !tableSchedule.data) return []
    return filterEntriesByMonth(
      tableSchedule.data.entries,
      app.monthYear,
      app.monthIndex,
    )
  })

  const displayEntries = $derived(groupEntriesForDisplay(monthEntries))
  const slotMap = $derived(buildSlotMap(displayEntries))
  const weeks = $derived(getMonthWeeks(app.monthYear, app.monthIndex))
  const rows = $derived(
    Math.max(6, ...displayEntries.map((entry) => entry.lessonNumber)),
  )

  const lessonTimes = $derived.by(() => {
    const values: Record<number, string[]> = {}
    for (const entry of displayEntries) {
      if (!entry.time) continue
      ;(values[entry.lessonNumber] ??= []).push(entry.time)
    }

    const consistent: Record<number, string> = {}
    for (const [lesson, times] of Object.entries(values)) {
      const distinct: string[] = []
      for (const time of times) {
        if (!distinct.includes(time)) distinct.push(time)
      }
      // Only show a time when every class of this pair uses the same slot.
      if (distinct.length === 1) consistent[Number(lesson)] = distinct[0]
    }
    return consistent
  })

  const localOrdinalIndex = $derived.by(() => {
    if (client?.kind === 'group' && tableSchedule.data) {
      const response = tableSchedule.data.response
      return buildOrdinalIndex([
        [response.client_name || client.name, response],
      ])
    }
    return emptyOrdinalIndex()
  })

  const ordinalIndex = $derived(
    client?.kind === 'teacher' ? tableOrdinals.index : localOrdinalIndex,
  )
  const ordinalLoading = $derived(
    client?.kind === 'teacher' && tableOrdinals.loading,
  )

  const isInitialLoading = $derived(
    tableSchedule.loading && !tableSchedule.data,
  )
  const lastUpdated = $derived(formatUpdated(tableSchedule.data?.lastUpdate))
  const isEmptyMonth = $derived(
    Boolean(tableSchedule.data) && displayEntries.length === 0,
  )

  let selectedEntry = $state<DisplayEntry | null>(null)

  const selectedOrdinal = $derived(
    selectedEntry
      ? getOrdinal(
          ordinalIndex,
          selectedEntry.date,
          selectedEntry.lessonNumber,
          selectedEntry.disciplineKey,
          selectedEntry.group,
        )
      : undefined,
  )

  $effect(() => {
    if (!client) {
      tableSchedule.clear()
      tableOrdinals.clear()
      return
    }
    void tableSchedule.load(client, year.startYear)
  })

  $effect(() => {
    if (!client || client.kind !== 'teacher') {
      tableOrdinals.clear()
      return
    }
    const groups = uniqueSorted(displayEntries.map((entry) => entry.group))
    if (groups.length > 0) {
      void tableOrdinals.load(groups, year.startYear)
    } else {
      tableOrdinals.clear()
    }
  })

  function refresh(): void {
    if (!client) return
    void tableSchedule.load(client, year.startYear, true)
    if (client.kind === 'teacher') {
      const groups = uniqueSorted(displayEntries.map((entry) => entry.group))
      void tableOrdinals.load(groups, year.startYear, true)
    }
  }

  function openEntry(entry: DisplayEntry): void {
    selectedEntry = entry
  }
</script>

<section class="table-view">
  <div class="toolbar card">
    <div class="client-field">
      <ClientCombobox
        id="table-client"
        label="Группа или преподаватель"
        items={app.clients}
        value={client}
        loading={app.clientsLoading}
        onSelect={(nextClient) => app.setTableClient(nextClient)}
      />
    </div>

    <div class="month-field">
      <MonthNav />
    </div>

    <div class="toolbar-actions">
      <Button
        variant="secondary"
        size="sm"
        onclick={() => app.goToCurrentMonth()}
      >
        Сегодня
      </Button>
      <IconButton
        label="Обновить расписание"
        disabled={!client || tableSchedule.loading}
        onclick={refresh}
      >
        <Icon name="refresh" size={18} />
      </IconButton>
    </div>

    <div class="status-line">
      <div class="status-left">
        <Badge variant="primary">Учебный год {year.label}</Badge>
        {#if client?.kind === 'teacher' && tableOrdinals.loading}
          <span class="ordinal-status">нумерация занятий…</span>
        {:else if client?.kind === 'teacher' && tableOrdinals.error}
          <span class="ordinal-status warning">
            {tableOrdinals.error}
          </span>
        {/if}
      </div>
      {#if lastUpdated}
        <span class="updated">{lastUpdated}</span>
      {/if}
    </div>
  </div>

  {#if tableSchedule.error}
    <ErrorBanner
      message={tableSchedule.error}
      onRetry={refresh}
    />
  {/if}

  {#if !client}
    <div class="card">
      <EmptyState
        icon="calendar"
        title="Выберите группу или преподавателя"
        description="Начните вводить название в поле выше. После выбора появится сетка расписания на месяц."
      />
    </div>
  {:else if isInitialLoading}
    <div class="skeleton-grid card">
      <Skeleton height="52px" />
      <Skeleton height="240px" />
      <Skeleton height="240px" />
      <Skeleton height="240px" />
    </div>
  {:else if tableSchedule.data}
    {#if isEmptyMonth}
      <div class="empty-note">
        <Icon name="inbox" size={17} />
        <span>В этом месяце занятий нет</span>
      </div>
    {:else}
      <div class="summary-line">
        <span>{formatClasses(displayEntries.length)} за месяц</span>
        <span class="summary-muted">
          {client.kind === 'teacher'
            ? `Групп в месяце: ${uniqueSorted(displayEntries.map((entry) => entry.group)).length}`
            : `Дисциплин: ${uniqueSorted(displayEntries.map((entry) => entry.disciplineKey)).length}`}
        </span>
      </div>
    {/if}

    <div class="scroll-hint">
      <Icon name="arrow-right" size={13} />
      <span>Прокрутите таблицу по горизонтали</span>
    </div>

    <div class="grid-scroll">
      <div class="month-grid">
        {#each weeks as week (week.startDate)}
          <WeekTable
            {week}
            {rows}
            {slotMap}
            kind={client.kind}
            {ordinalIndex}
            {ordinalLoading}
            {lessonTimes}
            onEntryClick={openEntry}
          />
        {/each}
      </div>
    </div>
  {/if}
</section>

{#if selectedEntry}
  <EntryDetailModal
    entry={selectedEntry}
    kind={client?.kind ?? 'group'}
    ordinal={selectedOrdinal}
    onClose={() => (selectedEntry = null)}
  />
{/if}

<style>
  .table-view {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
  }

  .toolbar {
    display: grid;
    grid-template-columns: minmax(280px, 1fr) auto auto;
    align-items: end;
    gap: 16px;
    padding: 16px;
  }

  .client-field {
    min-width: 0;
  }

  .month-field {
    display: flex;
    align-items: center;
    min-height: 42px;
  }

  .toolbar-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .status-line {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 22px;
    font-size: 11px;
    color: var(--text-faint);
  }

  .status-left {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .ordinal-status {
    color: var(--text-muted);
  }

  .ordinal-status.warning {
    color: var(--warning);
  }

  .updated {
    white-space: nowrap;
  }

  .summary-line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 0 4px;
    font-size: 12px;
    font-weight: 650;
    color: var(--text-muted);
  }

  .summary-muted {
    font-weight: 500;
    color: var(--text-faint);
  }

  .grid-scroll {
    max-width: 100%;
    min-width: 0;
    overflow-x: auto;
    border-radius: var(--radius-md);
    padding-bottom: 2px;
  }

  .scroll-hint {
    display: none;
    align-items: center;
    gap: 5px;
    padding: 0 4px;
    font-size: 11px;
    color: var(--text-faint);
  }

  @media (max-width: 900px) {
    .scroll-hint {
      display: flex;
    }
  }

  .month-grid {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 1120px;
  }

  .empty-note {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 14px;
    border: 1px dashed var(--border-strong);
    border-radius: var(--radius-md);
    background: color-mix(in srgb, var(--surface) 70%, transparent);
    color: var(--text-muted);
    font-size: 13px;
  }

  .skeleton-grid {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 16px;
  }

  @media (max-width: 1100px) {
    .toolbar {
      grid-template-columns: minmax(240px, 1fr) auto;
    }

    .toolbar-actions {
      grid-column: 2;
      grid-row: 1;
    }

    .month-field {
      grid-column: 1 / -1;
      grid-row: 2;
      justify-content: flex-start;
    }
  }

  @media (max-width: 640px) {
    .toolbar {
      grid-template-columns: 1fr;
      gap: 12px;
      padding: 12px;
    }

    .toolbar-actions {
      grid-column: 1;
      grid-row: auto;
      justify-content: flex-end;
    }

    .month-field {
      grid-column: 1;
      grid-row: auto;
    }

    .status-line {
      align-items: flex-start;
      flex-direction: column;
      gap: 4px;
    }

    .month-grid {
      min-width: 1040px;
    }

    .summary-line {
      align-items: flex-start;
      flex-direction: column;
      gap: 2px;
    }
  }
</style>
