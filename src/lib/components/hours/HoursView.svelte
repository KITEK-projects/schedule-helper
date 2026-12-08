<script lang="ts">
  import { app } from '../../state/app.svelte'
  import { hoursSchedule } from '../../state/queries.svelte'
  import { hoursPlans } from '../../state/hours.svelte'
  import { getAcademicYear, todayIso } from '../../domain/academic'
  import {
    buildHoursTable,
    buildRemainingPairs,
    getSelectionRange,
  } from '../../domain/hours'
  import {
    formatDateShort,
    formatPairs,
    formatUpdated,
  } from '../../domain/format'
  import ClientCombobox from '../search/ClientCombobox.svelte'
  import MonthlyHoursTable from './MonthlyHoursTable.svelte'
  import RemainingPairsTable from './RemainingPairsTable.svelte'
  import Badge from '../ui/Badge.svelte'
  import IconButton from '../ui/IconButton.svelte'
  import Icon from '../ui/Icon.svelte'
  import ErrorBanner from '../ui/ErrorBanner.svelte'
  import EmptyState from '../ui/EmptyState.svelte'
  import Skeleton from '../ui/Skeleton.svelte'

  type DisplayUnit = 'pairs' | 'hours'

  const today = todayIso()
  let displayUnit = $state<DisplayUnit>('pairs')
  const teacherClient = $derived(
    app.disciplineTeacher
      ? { name: app.disciplineTeacher, kind: 'teacher' as const }
      : null,
  )
  const year = $derived(getAcademicYear(app.disciplineYear))
  const data = $derived(hoursSchedule.data)
  const entries = $derived(data?.entries ?? [])
  const matrix = $derived(buildHoursTable(entries, year))
  const remaining = $derived(
    buildRemainingPairs(entries, year, app.hoursSemester, today),
  )
  const selectionRange = $derived(
    getSelectionRange(app.disciplineYear, app.hoursSemester),
  )
  const periodLabel = $derived(
    `${app.hoursSemester === 'all' ? 'Весь учебный год' : `Семестр ${app.hoursSemester}`} · ${formatDateShort(selectionRange.startDate)} — ${formatDateShort(selectionRange.endDate)}`,
  )
  const showSemesterColumn = $derived(app.hoursSemester !== 'all')
  const lastUpdated = $derived(formatUpdated(data?.lastUpdate))
  const isLoading = $derived(hoursSchedule.loading && !hoursSchedule.data)

  $effect(() => {
    if (!teacherClient) {
      hoursSchedule.clear()
      return
    }
    void hoursSchedule.load(teacherClient, app.disciplineYear)
  })

  function refresh(): void {
    if (!teacherClient) return
    void hoursSchedule.load(teacherClient, app.disciplineYear, true)
  }

  function planFor(columnKey: string): number | null {
    return hoursPlans.get(app.disciplineTeacher, app.disciplineYear, columnKey)
  }

  function setPlan(columnKey: string, value: number | null): void {
    hoursPlans.set(app.disciplineTeacher, app.disciplineYear, columnKey, value)
  }
</script>

<section class="hours-view">
  <div class="filters-card card">
    <div class="filter-grid">
      <div class="field">
        <ClientCombobox
          id="hours-teacher"
          label="Преподаватель"
          items={app.teachers}
          value={teacherClient}
          loading={app.clientsLoading}
          placeholder="Начните вводить ФИО…"
          onSelect={(client) => app.setDisciplineTeacher(client?.name ?? '')}
        />
      </div>

      <div class="field">
        <label for="hours-year">Учебный год</label>
        <div class="select-wrap">
          <select
            id="hours-year"
            class="input select"
            value={app.disciplineYear}
            disabled={!teacherClient}
            onchange={(event) =>
              app.setDisciplineYear(Number(event.currentTarget.value))}
          >
            {#each app.academicYears as academicYear (academicYear.startYear)}
              <option value={academicYear.startYear}>
                {academicYear.label}
              </option>
            {/each}
          </select>
          <span class="select-chevron" aria-hidden="true">
            <Icon name="chevron-down" size={16} />
          </span>
        </div>
      </div>

      <div class="field">
        <label for="hours-semester">Семестр</label>
        <div class="select-wrap">
          <select
            id="hours-semester"
            class="input select"
            value={app.hoursSemester}
            disabled={!teacherClient}
            onchange={(event) => {
              const value = event.currentTarget.value
              app.setHoursSemester(
                value === 'all' ? 'all' : Number(value) === 2 ? 2 : 1,
              )
            }}
          >
            <option value={1}>1 семестр</option>
            <option value={2}>2 семестр</option>
            <option value="all">Оба семестра</option>
          </select>
          <span class="select-chevron" aria-hidden="true">
            <Icon name="chevron-down" size={16} />
          </span>
        </div>
      </div>
    </div>

    <div class="filter-footer">
      <div class="filter-status">
        <Badge variant="primary">Учебный год {year.label}</Badge>
        <span class="muted">{periodLabel}</span>
      </div>
      <div class="filter-actions">
        {#if lastUpdated}<span class="muted">{lastUpdated}</span>{/if}
        <IconButton
          label="Обновить расписание"
          disabled={!teacherClient || hoursSchedule.loading}
          onclick={refresh}
        >
          <Icon name="refresh" size={18} />
        </IconButton>
      </div>
    </div>
  </div>

  {#if hoursSchedule.error}
    <ErrorBanner message={hoursSchedule.error} onRetry={refresh} />
  {/if}

  {#if !teacherClient}
    <div class="card">
      <EmptyState
        icon="graduation-cap"
        title="Выберите преподавателя"
        description="Покажем годовые часы по дисциплинам и группам, а также сколько пар уже прошло и сколько осталось."
      />
    </div>
  {:else if isLoading}
    <div class="skeleton-list card">
      <Skeleton height="56px" />
      <Skeleton height="220px" />
      <Skeleton height="56px" />
      <Skeleton height="260px" />
    </div>
  {:else if data && entries.length === 0}
    <div class="card">
      <EmptyState
        icon="inbox"
        title="Занятий не найдено"
        description="За выбранный учебный год у преподавателя нет занятий в расписании."
      />
    </div>
  {:else if data}
    <section class="table-card card">
      <header class="table-head">
        <div class="table-title">
          <h2>Часы за учебный год</h2>
          <p>1 пара = 2 часа · по месяцам, по расписанию за {year.label}</p>
        </div>
        <Badge variant="primary">{matrix.totalHours} ч</Badge>
      </header>
      <MonthlyHoursTable table={matrix} />
    </section>

    <section class="table-card card">
      <header class="table-head">
        <div class="table-title">
          <h2>{displayUnit === 'hours' ? 'Осталось часов' : 'Осталось пар'}</h2>
          <p>
            {periodLabel} · по дисциплинам и группам, занятия до сегодняшнего дня
          </p>
        </div>
        <div class="table-head-actions">
          <div
            class="unit-toggle"
            role="radiogroup"
            aria-label="Единицы измерения"
          >
            <label class="unit-option" class:active={displayUnit === 'pairs'}>
              <input
                type="radio"
                name="hours-unit"
                value="pairs"
                checked={displayUnit === 'pairs'}
                onchange={() => (displayUnit = 'pairs')}
              />
              <span>Пары</span>
            </label>
            <label class="unit-option" class:active={displayUnit === 'hours'}>
              <input
                type="radio"
                name="hours-unit"
                value="hours"
                checked={displayUnit === 'hours'}
                onchange={() => (displayUnit = 'hours')}
              />
              <span>Часы</span>
            </label>
          </div>
          <Badge variant="neutral">
            {displayUnit === 'hours'
              ? `${remaining.totalYearPairs * 2} ч`
              : formatPairs(remaining.totalYearPairs)} за год
          </Badge>
        </div>
      </header>
      <RemainingPairsTable
        table={remaining}
        {planFor}
        onPlanInput={setPlan}
        showSemester={showSemesterColumn}
        unit={displayUnit}
      />
    </section>
  {/if}
</section>

<style>
  .hours-view {
    display: flex;
    flex-direction: column;
    gap: 16px;
    max-width: 1200px;
    margin: 0 auto;
  }

  .filters-card {
    padding: 16px;
  }

  .filter-grid {
    display: grid;
    grid-template-columns: minmax(260px, 1.4fr) 160px 180px;
    gap: 14px;
    align-items: end;
  }

  .field {
    min-width: 0;
  }

  .field > label {
    display: block;
    margin-bottom: 7px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.02em;
    color: var(--text-muted);
    text-transform: uppercase;
  }

  .select-wrap {
    position: relative;
  }

  .select-chevron {
    position: absolute;
    top: 50%;
    right: 12px;
    display: grid;
    place-items: center;
    color: var(--text-muted);
    transform: translateY(-50%);
    pointer-events: none;
  }

  .select:disabled + .select-chevron {
    opacity: 0.55;
  }

  .filter-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px solid var(--border);
    font-size: 11px;
    color: var(--text-faint);
  }

  .filter-status,
  .filter-actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .muted {
    color: var(--text-faint);
  }

  .table-card {
    overflow: hidden;
  }

  .table-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 14px 16px;
    border-bottom: 1px solid var(--border);
    background: var(--surface-2);
  }

  .table-title {
    min-width: 0;
  }

  .table-title h2 {
    margin: 0;
    font-size: 15px;
    font-weight: 800;
    letter-spacing: -0.01em;
  }

  .table-title p {
    margin: 3px 0 0;
    font-size: 11px;
    color: var(--text-faint);
  }

  .table-head-actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    flex-shrink: 0;
  }

  .unit-toggle {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 3px;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--surface);
  }

  .unit-option {
    position: relative;
    display: inline-flex;
    cursor: pointer;
  }

  .unit-option input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
  }

  .unit-option span {
    padding: 4px 10px;
    border-radius: 7px;
    font-size: 12px;
    font-weight: 700;
    color: var(--text-muted);
    transition:
      background-color 140ms ease,
      color 140ms ease;
  }

  .unit-option:hover span {
    color: var(--text);
  }

  .unit-option.active span {
    background: var(--primary-soft);
    color: var(--primary-text);
  }

  .unit-option input:focus-visible + span {
    outline: 2px solid var(--primary);
    outline-offset: 2px;
  }

  .skeleton-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 16px;
  }

  @media (max-width: 900px) {
    .filter-grid {
      grid-template-columns: minmax(0, 1fr) 150px;
    }

    .filter-grid .field:last-child {
      grid-column: 1 / -1;
    }
  }

  @media (max-width: 640px) {
    .filters-card {
      padding: 12px;
    }

    .filter-grid {
      grid-template-columns: 1fr;
    }

    .filter-grid .field:last-child {
      grid-column: 1;
    }

    .filter-footer {
      align-items: flex-start;
      flex-direction: column;
    }

    .table-head {
      align-items: flex-start;
      flex-direction: column;
      gap: 8px;
    }

    .table-head-actions {
      width: 100%;
      justify-content: space-between;
    }
  }
</style>
