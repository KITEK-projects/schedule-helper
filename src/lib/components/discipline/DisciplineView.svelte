<script lang="ts">
  import { app } from '../../state/app.svelte'
  import {
    disciplineOrdinals,
    disciplineSchedule,
  } from '../../state/queries.svelte'
  import { getAcademicYear } from '../../domain/academic'
  import {
    buildDisciplineRows,
    getGroups,
    getSubjects,
    uniqueSorted,
    type DisciplineRow,
  } from '../../domain/schedule'
  import {
    formatClasses,
    formatDayNumber,
    formatDateLong,
    formatMonthYear,
    formatPair,
    formatUpdated,
    weekdayShortFromIso,
  } from '../../domain/format'
  import { getOrdinal } from '../../domain/ordinals'
  import { colorIndex } from '../../domain/color'
  import ClientCombobox from '../search/ClientCombobox.svelte'
  import GroupChips from './GroupChips.svelte'
  import Badge from '../ui/Badge.svelte'
  import IconButton from '../ui/IconButton.svelte'
  import Icon from '../ui/Icon.svelte'
  import ErrorBanner from '../ui/ErrorBanner.svelte'
  import EmptyState from '../ui/EmptyState.svelte'
  import Skeleton from '../ui/Skeleton.svelte'

  const teacherClient = $derived(
    app.disciplineTeacher
      ? { name: app.disciplineTeacher, kind: 'teacher' as const }
      : null,
  )
  const year = $derived(getAcademicYear(app.disciplineYear))
  const data = $derived(disciplineSchedule.data)
  const entries = $derived(data?.entries ?? [])
  const subjects = $derived(getSubjects(entries))
  const selectedSubject = $derived(
    subjects.find((subject) => subject.key === app.disciplineKey) ?? null,
  )
  const disciplineEntries = $derived(
    selectedSubject
      ? entries.filter((entry) => entry.disciplineKey === selectedSubject.key)
      : [],
  )
  const groups = $derived(getGroups(disciplineEntries))
  const filteredEntries = $derived(
    app.disciplineGroup
      ? disciplineEntries.filter(
          (entry) => entry.group === app.disciplineGroup,
        )
      : disciplineEntries,
  )
  const rows = $derived(buildDisciplineRows(filteredEntries))
  const ordinalIndex = $derived(disciplineOrdinals.index)
  const ordinalLoading = $derived(disciplineOrdinals.loading)
  const lastUpdated = $derived(formatUpdated(data?.lastUpdate))
  const isLoading = $derived(
    disciplineSchedule.loading && !disciplineSchedule.data,
  )

  interface MonthGroup {
    key: string
    label: string
    rows: DisciplineRow[]
  }

  const monthGroups = $derived.by((): MonthGroup[] => {
    const map: Record<string, MonthGroup> = {}
    for (const row of rows) {
      const key = row.date.slice(0, 7)
      let group = map[key]
      if (!group) {
        group = {
          key,
          label: formatMonthYear(
            Number(key.slice(0, 4)),
            Number(key.slice(5, 7)) - 1,
          ),
          rows: [],
        }
        map[key] = group
      }
      group.rows.push(row)
    }
    return Object.values(map).sort((a, b) => a.key.localeCompare(b.key))
  })

  $effect(() => {
    if (!teacherClient) {
      disciplineSchedule.clear()
      disciplineOrdinals.clear()
      return
    }
    void disciplineSchedule.load(teacherClient, app.disciplineYear)
  })

  $effect(() => {
    if (!data) return
    if (subjects.length === 0) {
      if (app.disciplineName) app.setDisciplineName('')
      return
    }
    if (!subjects.some((subject) => subject.key === app.disciplineKey)) {
      app.setDisciplineName(subjects[0].name)
    }
  })

  $effect(() => {
    if (!data || !selectedSubject || !app.disciplineGroup) return
    if (!groups.some((group) => group.name === app.disciplineGroup)) {
      app.setDisciplineGroup('')
    }
  })

  $effect(() => {
    if (!teacherClient || !selectedSubject) {
      disciplineOrdinals.clear()
      return
    }
    const groupNames = uniqueSorted(
      disciplineEntries.map((entry) => entry.group),
    )
    if (groupNames.length > 0) {
      void disciplineOrdinals.load(groupNames, app.disciplineYear)
    } else {
      disciplineOrdinals.clear()
    }
  })

  function refresh(): void {
    if (!teacherClient) return
    void disciplineSchedule.load(teacherClient, app.disciplineYear, true)
    const groupNames = uniqueSorted(
      disciplineEntries.map((entry) => entry.group),
    )
    void disciplineOrdinals.load(groupNames, app.disciplineYear, true)
  }

  function ordinalFor(row: DisciplineRow, groupName: string): number | undefined {
    return getOrdinal(
      ordinalIndex,
      row.date,
      row.lessonNumber,
      row.disciplineKey,
      groupName,
    )
  }

  function rowTypes(row: DisciplineRow): string[] {
    return uniqueSorted(row.groups.map((group) => group.type))
  }

  function rowLocations(row: DisciplineRow): string[] {
    return uniqueSorted(row.groups.map((group) => group.location))
  }
</script>

<section class="discipline-view">
  <div class="filters-card card">
    <div class="filter-grid">
      <div class="field">
        <ClientCombobox
          id="discipline-teacher"
          label="Преподаватель"
          items={app.teachers}
          value={teacherClient}
          loading={app.clientsLoading}
          placeholder="Начните вводить ФИО…"
          onSelect={(client) => app.setDisciplineTeacher(client?.name ?? '')}
        />
      </div>

      <div class="field">
        <label for="discipline-year">Учебный год</label>
        <div class="select-wrap">
          <select
            id="discipline-year"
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
        <label for="discipline-name">Дисциплина</label>
        <div class="select-wrap">
          <select
            id="discipline-name"
            class="input select"
            value={selectedSubject?.name ?? ''}
            disabled={!teacherClient || subjects.length === 0}
            onchange={(event) =>
              app.setDisciplineName(event.currentTarget.value)}
          >
            {#if subjects.length === 0}
              <option value="">
                {teacherClient ? 'Нет дисциплин за год' : 'Сначала выберите преподавателя'}
              </option>
            {:else}
              <option value="">Выберите дисциплину</option>
              {#each subjects as subject (subject.key)}
                <option value={subject.name}>
                  {subject.name} · {subject.count}
                </option>
              {/each}
            {/if}
          </select>
          <span class="select-chevron" aria-hidden="true">
            <Icon name="chevron-down" size={16} />
          </span>
        </div>
      </div>

      {#if groups.length > 1}
        <div class="field group-field">
          <GroupChips
            {groups}
            value={app.disciplineGroup}
            onChange={(group) => app.setDisciplineGroup(group)}
          />
        </div>
      {/if}
    </div>

    <div class="filter-footer">
      <div class="filter-status">
        <Badge variant="primary">Учебный год {year.label}</Badge>
        {#if ordinalLoading}
          <span class="muted">нумерация занятий…</span>
        {:else if disciplineOrdinals.error}
          <span class="warning">{disciplineOrdinals.error}</span>
        {/if}
      </div>
      <div class="filter-actions">
        {#if lastUpdated}<span class="muted">{lastUpdated}</span>{/if}
        <IconButton
          label="Обновить расписание"
          disabled={!teacherClient || disciplineSchedule.loading}
          onclick={refresh}
        >
          <Icon name="refresh" size={18} />
        </IconButton>
      </div>
    </div>
  </div>

  {#if disciplineSchedule.error}
    <ErrorBanner message={disciplineSchedule.error} onRetry={refresh} />
  {/if}

  {#if !teacherClient}
    <div class="card">
      <EmptyState
        icon="graduation-cap"
        title="Выберите преподавателя"
        description="Затем выберите учебный год и дисциплину — покажем все занятия, которые пришли из API, с порядковыми номерами по каждой группе."
      />
    </div>
  {:else if isLoading}
    <div class="skeleton-list card">
      <Skeleton height="48px" />
      <Skeleton height="120px" />
      <Skeleton height="120px" />
      <Skeleton height="120px" />
    </div>
  {:else if data && subjects.length === 0}
    <div class="card">
      <EmptyState
        icon="book"
        title="Дисциплин не найдено"
        description="За выбранный учебный год у преподавателя нет занятий в расписании."
      />
    </div>
  {:else if data && !selectedSubject}
    <div class="card">
      <EmptyState
        icon="book"
        title="Выберите дисциплину"
        description="После выбора дисциплины появится список всех занятий по группам."
      />
    </div>
  {:else if selectedSubject}
    <div class="summary-card card">
      <div class="summary-main">
        <div class="summary-icon"><Icon name="book" size={21} /></div>
        <div class="summary-text">
          <h2>{selectedSubject.name}</h2>
          <p>
            {app.disciplineTeacher} · {year.label}
            {#if app.disciplineGroup}
              · группа {app.disciplineGroup}
            {/if}
          </p>
        </div>
      </div>
      <div class="summary-stats">
        <div class="stat">
          <span class="stat-value">{rows.length}</span>
          <span class="stat-label">занятий</span>
        </div>
        <div class="stat">
          <span class="stat-value">
            {app.disciplineGroup ? 1 : groups.length}
          </span>
          <span class="stat-label">групп</span>
        </div>
        {#if lastUpdated}
          <span class="summary-updated">{lastUpdated}</span>
        {/if}
      </div>
    </div>

    {#if monthGroups.length === 0}
      <div class="card">
        <EmptyState
          icon="inbox"
          title="Занятий не найдено"
          description="Попробуйте изменить учебный год, дисциплину или фильтр по группе."
        />
      </div>
    {:else}
      {#each monthGroups as month (month.key)}
        <section class="month-section card">
          <header class="month-head">
            <h3>{month.label}</h3>
            <span>{formatClasses(month.rows.length)}</span>
          </header>

          <div class="class-list">
            {#each month.rows as row (row.key)}
              {@const types = rowTypes(row)}
              {@const locations = rowLocations(row)}
              <article class="class-row">
                <div class="date-block" title={formatDateLong(row.date)}>
                  <span class="date-day">{formatDayNumber(row.date)}</span>
                  <span class="date-weekday">{weekdayShortFromIso(row.date)}</span>
                </div>

                <div class="row-content">
                  <div class="row-top">
                    <span class="pair-badge">{formatPair(row.lessonNumber)}</span>
                    {#if row.time}
                      <span class="time">
                        <Icon name="clock" size={13} />
                        {row.time}
                      </span>
                    {/if}
                  </div>

                  <div class="group-chips">
                    {#each row.groups as group (group.name)}
                      {@const ordinal = ordinalFor(row, group.name)}
                      {@const color = colorIndex(group.name)}
                      <span class="group-chip accent-{color}">
                        <span class="dot"></span>
                        <span class="group-name">{group.name}</span>
                        {#if ordinal !== undefined}
                          <span class="ordinal">№ {ordinal}</span>
                        {:else if ordinalLoading}
                          <span class="ordinal pending">…</span>
                        {/if}
                      </span>
                    {/each}
                  </div>

                  {#if types.length > 0 || locations.length > 0}
                    <div class="row-meta">
                      {#if types.length > 0}
                        <span>{types.join(' · ')}</span>
                      {/if}
                      {#if locations.length > 0}
                        <span class="location">
                          <Icon name="map-pin" size={12} />
                          {locations.join(', ')}
                        </span>
                      {/if}
                    </div>
                  {/if}
                </div>
              </article>
            {/each}
          </div>
        </section>
      {/each}
    {/if}
  {/if}
</section>

<style>
  .discipline-view {
    display: flex;
    flex-direction: column;
    gap: 16px;
    max-width: 1100px;
    margin: 0 auto;
  }

  .filters-card {
    padding: 16px;
  }

  .filter-grid {
    display: grid;
    grid-template-columns: minmax(260px, 1.2fr) 150px minmax(240px, 1fr);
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

  .group-field {
    grid-column: 1 / -1;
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

  .warning {
    color: var(--warning);
  }

  .summary-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    padding: 16px 18px;
  }

  .summary-main {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .summary-icon {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    flex-shrink: 0;
    border-radius: 13px;
    background: var(--primary-soft);
    color: var(--primary);
  }

  .summary-text {
    min-width: 0;
  }

  .summary-text h2 {
    margin: 0;
    font-size: 17px;
    font-weight: 800;
    letter-spacing: -0.01em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .summary-text p {
    margin: 3px 0 0;
    font-size: 12px;
    color: var(--text-muted);
  }

  .summary-stats {
    display: flex;
    align-items: center;
    gap: 20px;
    flex-shrink: 0;
  }

  .stat {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
  }

  .stat-value {
    font-size: 20px;
    font-weight: 800;
    line-height: 1;
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }

  .stat-label {
    margin-top: 3px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--text-faint);
  }

  .summary-updated {
    font-size: 10px;
    color: var(--text-faint);
    white-space: nowrap;
  }

  .month-section {
    overflow: hidden;
  }

  .month-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 11px 16px;
    border-bottom: 1px solid var(--border);
    background: var(--surface-2);
  }

  .month-head h3 {
    margin: 0;
    font-size: 13px;
    font-weight: 800;
    letter-spacing: 0.01em;
  }

  .month-head span {
    font-size: 11px;
    color: var(--text-faint);
  }

  .class-list {
    display: flex;
    flex-direction: column;
  }

  .class-row {
    display: grid;
    grid-template-columns: 62px minmax(0, 1fr);
    gap: 14px;
    padding: 13px 16px;
    border-bottom: 1px solid var(--border);
    transition: background-color 120ms ease;
  }

  .class-row:last-child {
    border-bottom: 0;
  }

  .class-row:hover {
    background: var(--surface-hover);
  }

  .date-block {
    display: flex;
    flex-direction: column;
    align-items: center;
    align-self: start;
    padding-top: 2px;
  }

  .date-day {
    font-size: 24px;
    font-weight: 800;
    line-height: 1;
    letter-spacing: -0.03em;
    font-variant-numeric: tabular-nums;
  }

  .date-weekday {
    margin-top: 3px;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--text-faint);
  }

  .row-content {
    min-width: 0;
  }

  .row-top {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .pair-badge {
    display: inline-flex;
    align-items: center;
    height: 22px;
    padding: 0 8px;
    border-radius: 6px;
    background: var(--surface-3);
    color: var(--text-muted);
    font-size: 11px;
    font-weight: 700;
  }

  .time {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 11px;
    color: var(--text-faint);
    font-variant-numeric: tabular-nums;
  }

  .group-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 7px;
  }

  .group-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 28px;
    padding: 2px 4px 2px 8px;
    border: 1px solid color-mix(in srgb, var(--accent) 28%, var(--border));
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent-text);
    font-size: 12px;
    font-weight: 700;
  }

  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--accent);
  }

  .group-name {
    line-height: 1.2;
  }

  .ordinal {
    display: inline-flex;
    align-items: center;
    height: 22px;
    padding: 0 7px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--accent) 16%, var(--surface));
    color: var(--accent-text);
    font-size: 10px;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }

  .ordinal.pending {
    opacity: 0.55;
  }

  .row-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 6px;
    font-size: 11px;
    color: var(--text-faint);
  }

  .location {
    display: inline-flex;
    align-items: center;
    gap: 3px;
  }

  .skeleton-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 16px;
  }

  @media (max-width: 900px) {
    .filter-grid {
      grid-template-columns: 1fr 150px;
    }

    .field:nth-child(3) {
      grid-column: 1 / -1;
    }

    .summary-card {
      align-items: flex-start;
      flex-direction: column;
    }

    .summary-stats {
      width: 100%;
      justify-content: space-between;
    }
  }

  @media (max-width: 640px) {
    .filters-card {
      padding: 12px;
    }

    .filter-grid {
      grid-template-columns: 1fr;
    }

    .field:nth-child(3),
    .group-field {
      grid-column: 1;
    }

    .filter-footer {
      align-items: flex-start;
      flex-direction: column;
    }

    .class-row {
      grid-template-columns: 48px minmax(0, 1fr);
      gap: 10px;
      padding: 12px;
    }

    .date-day {
      font-size: 21px;
    }

    .summary-text h2 {
      white-space: normal;
    }
  }
</style>
