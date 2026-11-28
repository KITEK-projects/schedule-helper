<script lang="ts">
  import type { CalendarWeek } from '../../domain/academic'
  import type {
    ClientKind,
    DisplayEntry,
  } from '../../domain/schedule'
  import type { OrdinalIndex } from '../../domain/ordinals'
  import {
    formatMonthShort,
    formatWeekRange,
    formatClasses,
    weekdayShort,
  } from '../../domain/format'
  import ScheduleCell from './ScheduleCell.svelte'

  let {
    week,
    rows,
    slotMap,
    kind,
    ordinalIndex,
    ordinalLoading,
    lessonTimes,
    onEntryClick,
  }: {
    week: CalendarWeek
    rows: number
    slotMap: Record<string, DisplayEntry[]>
    kind: ClientKind
    ordinalIndex: OrdinalIndex
    ordinalLoading: boolean
    lessonTimes: Record<number, string>
    onEntryClick: (entry: DisplayEntry) => void
  } = $props()

  const total = $derived(
    week.days.reduce((sum, day) => sum + dayCount(day.date), 0),
  )

  function entriesFor(date: string, lesson: number): DisplayEntry[] {
    return slotMap[`${date}|${lesson}`] ?? []
  }

  function dayCount(date: string): number {
    let count = 0
    for (let lesson = 1; lesson <= rows; lesson += 1) {
      count += entriesFor(date, lesson).length
    }
    return count
  }

  function shortTime(time: string | undefined): string {
    if (!time) return ''
    const first = time.split(',')[0]?.trim() ?? time
    return first.replace(/\s*-\s*/g, '–')
  }
</script>

<div class="week-block">
  <div class="week-head">
    <span class="caption-range">{formatWeekRange(week.startDate, week.endDate)}</span>
    <span class="caption-total">{formatClasses(total)}</span>
  </div>
  <table>
    <caption class="sr-only">
      Неделя {formatWeekRange(week.startDate, week.endDate)}, {formatClasses(total)}
    </caption>
    <thead>
      <tr>
        <th scope="col" class="pair-col pair-head">Пара</th>
        {#each week.days as day (day.date)}
          <th
            scope="col"
            class="day-head"
            class:today={day.isToday}
            class:weekend={day.isWeekend}
            class:outside={!day.inMonth}
          >
            <span class="weekday">{weekdayShort(day.weekday)}</span>
            <span class="day-number">{day.day}</span>
            {#if !day.inMonth}
              <span class="day-month">{formatMonthShort(day.month)}</span>
            {/if}
          </th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each Array.from({ length: rows }, (_, index) => index + 1) as lesson (lesson)}
        <tr>
          <th scope="row" class="pair-col pair-cell">
            <span class="pair-number">{lesson}</span>
            {#if lessonTimes[lesson]}
              <span class="pair-time" title={lessonTimes[lesson]}>
                {shortTime(lessonTimes[lesson])}
              </span>
            {/if}
          </th>
          {#each week.days as day (day.date)}
            <td
              class="slot-cell"
              class:today={day.isToday}
              class:weekend={day.isWeekend}
              class:outside={!day.inMonth}
            >
              <ScheduleCell
                entries={entriesFor(day.date, lesson)}
                {kind}
                {ordinalIndex}
                {ordinalLoading}
                {onEntryClick}
              />
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
    <tfoot>
      <tr>
        <th scope="row" class="pair-col count-head">Итого</th>
        {#each week.days as day (day.date)}
          <td
            class="day-count"
            class:today={day.isToday}
            class:weekend={day.isWeekend}
            class:outside={!day.inMonth}
          >
            {dayCount(day.date)}
          </td>
        {/each}
      </tr>
    </tfoot>
  </table>
</div>

<style>
  .week-block {
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
  }

  table {
    width: 100%;
    min-width: 1120px;
    border-collapse: separate;
    border-spacing: 0;
    table-layout: fixed;
  }

  .week-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 9px 14px;
    border-bottom: 1px solid var(--border);
    background: var(--surface-2);
    text-align: left;
  }

  .caption-range {
    font-size: 12px;
    font-weight: 750;
    color: var(--text-muted);
    letter-spacing: 0.01em;
    white-space: nowrap;
  }

  .caption-total {
    font-size: 11px;
    color: var(--text-faint);
    white-space: nowrap;
  }

  th,
  td {
    border-right: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
  }

  tr > :last-child {
    border-right: 0;
  }

  tbody tr:last-child > * {
    border-bottom: 0;
  }

  th {
    font-weight: 600;
  }

  .pair-col {
    position: sticky;
    left: 0;
    z-index: 3;
    width: 88px;
    background: var(--surface);
  }

  .pair-head {
    padding: 8px 6px;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--text-faint);
    background: var(--surface-2);
  }

  .day-head {
    padding: 7px 6px 8px;
    background: var(--surface-2);
    text-align: center;
    color: var(--text-muted);
  }

  .day-head .weekday {
    display: block;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--text-faint);
  }

  .day-head .day-number {
    display: block;
    margin-top: 1px;
    font-size: 16px;
    font-weight: 800;
    line-height: 1.05;
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }

  .day-head .day-month {
    display: block;
    margin-top: 1px;
    font-size: 9px;
    font-weight: 700;
    color: var(--text-faint);
  }

  .day-head.today {
    background: var(--primary-soft);
    color: var(--primary-text);
  }

  .day-head.today .weekday,
  .day-head.today .day-number {
    color: var(--primary-text);
  }

  .day-head.weekend:not(.today) {
    background: var(--surface-3);
  }

  .day-head.outside {
    opacity: 0.55;
  }

  .pair-cell {
    padding: 8px 5px;
    text-align: center;
    vertical-align: top;
    background: var(--surface);
  }

  .pair-number {
    display: block;
    font-size: 16px;
    font-weight: 800;
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }

  .pair-time {
    display: block;
    margin-top: 2px;
    font-size: 9px;
    line-height: 1.2;
    color: var(--text-faint);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .slot-cell {
    padding: 4px;
    vertical-align: top;
    background: var(--surface);
    transition: background-color 120ms ease;
  }

  .slot-cell:hover {
    background: var(--surface-hover);
  }

  .slot-cell.today {
    background: color-mix(in srgb, var(--primary) 6%, var(--surface));
  }

  .slot-cell.weekend:not(.today) {
    background: color-mix(in srgb, var(--surface-2) 65%, var(--surface));
  }

  .slot-cell.outside {
    background: var(--surface-2);
  }

  .slot-cell.outside :global(.entry) {
    opacity: 0.72;
  }

  .count-head,
  .day-count {
    padding: 6px;
    background: var(--surface-2);
    font-size: 11px;
    font-weight: 700;
    color: var(--text-muted);
    text-align: center;
    font-variant-numeric: tabular-nums;
  }

  .count-head {
    font-size: 9px;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--text-faint);
  }

  .day-count.today {
    background: var(--primary-soft);
    color: var(--primary-text);
  }

  .day-count.weekend:not(.today) {
    background: var(--surface-3);
  }

  .day-count.outside {
    opacity: 0.55;
  }

  @media (max-width: 900px) {
    table {
      min-width: 1040px;
    }

    .pair-col {
      width: 76px;
    }
  }
</style>
