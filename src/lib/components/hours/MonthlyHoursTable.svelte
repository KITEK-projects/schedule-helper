<script lang="ts">
  import type { MonthlyHoursTable } from '../../domain/hours'
  import { formatMonthName } from '../../domain/format'
  import Icon from '../ui/Icon.svelte'

  let { table }: { table: MonthlyHoursTable } = $props()
</script>

<div class="scroll-hint">
  <Icon name="arrow-right" size={13} />
  <span>Прокрутите таблицу по горизонтали</span>
</div>

<div class="table-scroll">
  <table class="hours-table">
    <caption class="sr-only">
      Часы за учебный год по месяцам, дисциплинам и группам
    </caption>
    <thead>
      <tr>
        <th scope="col" rowspan="2" class="month-col">Месяц</th>
        {#each table.disciplines as discipline (discipline.key)}
          <th
            scope="colgroup"
            colspan={discipline.groups.length}
            class="discipline-head"
          >
            {discipline.name}
          </th>
        {/each}
        <th scope="col" rowspan="2" class="total-col">Всего</th>
      </tr>
      <tr>
        {#each table.disciplines as discipline (discipline.key)}
          {#each discipline.groups as group, index (group.key)}
            <th scope="col" class="group-head" class:group-start={index === 0}>
              {group.group}
            </th>
          {/each}
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each table.months as month (month.key)}
        <tr>
          <th scope="row" class="month-col">
            {formatMonthName(month.monthIndex)}
          </th>
          {#each table.disciplines as discipline (discipline.key)}
            {#each discipline.groups as group, index (group.key)}
              {@const hours = month.hours[group.key] ?? 0}
              <td class="num-cell" class:group-start={index === 0}>
                {#if hours > 0}
                  {hours}
                {:else}
                  <span class="empty">—</span>
                {/if}
              </td>
            {/each}
          {/each}
          <td class="num-cell total-cell">{month.totalHours}</td>
        </tr>
      {/each}
    </tbody>
    <tfoot>
      <tr>
        <th scope="row" class="month-col">Всего часов за год</th>
        {#each table.disciplines as discipline (discipline.key)}
          {#each discipline.groups as group, index (group.key)}
            <td class="num-cell" class:group-start={index === 0}>
              {group.totalHours}
            </td>
          {/each}
        {/each}
        <td class="num-cell grand-cell">{table.totalHours}</td>
      </tr>
    </tfoot>
  </table>
</div>

<style>
  .scroll-hint {
    display: none;
    align-items: center;
    gap: 5px;
    padding: 8px 16px 0;
    font-size: 11px;
    color: var(--text-faint);
  }

  .table-scroll {
    max-width: 100%;
    min-width: 0;
    overflow-x: auto;
  }

  table {
    width: 100%;
    min-width: 760px;
    border-collapse: separate;
    border-spacing: 0;
  }

  th,
  td {
    padding: 9px 10px;
    border-bottom: 1px solid var(--border);
    font-size: 13px;
    white-space: nowrap;
  }

  thead th {
    background: var(--surface-2);
    color: var(--text-faint);
    font-weight: 800;
  }

  .discipline-head {
    padding: 7px 10px;
    border-left: 1px solid var(--border);
    font-size: 11px;
    line-height: 1.3;
    text-align: center;
    text-transform: none;
    white-space: normal;
    color: var(--text-muted);
  }

  .group-head {
    padding: 5px 8px 7px;
    border-left: 1px solid var(--border);
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.03em;
    text-align: center;
    color: var(--text-faint);
  }

  .month-col {
    position: sticky;
    left: 0;
    z-index: 3;
    width: 160px;
    min-width: 130px;
    border-right: 1px solid var(--border);
    background: var(--surface);
    text-align: left;
    font-weight: 650;
  }

  thead .month-col {
    z-index: 5;
    background: var(--surface-2);
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--text-faint);
  }

  .total-col,
  .total-cell {
    font-weight: 800;
    background: color-mix(in srgb, var(--primary-soft) 60%, var(--surface));
  }

  .total-col {
    position: sticky;
    right: 0;
    z-index: 3;
    min-width: 72px;
    border-left: 1px solid var(--border);
    color: var(--text-faint);
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.05em;
    text-align: center;
    text-transform: uppercase;
  }

  thead .total-col {
    z-index: 5;
  }

  .num-cell {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .group-start {
    border-left: 1px solid var(--border);
  }

  .empty {
    color: var(--text-faint);
  }

  tfoot th,
  tfoot td {
    border-bottom: 0;
    background: var(--surface-2);
    font-size: 12px;
    font-weight: 800;
  }

  tfoot .month-col {
    background: var(--surface-2);
  }

  .grand-cell {
    background: var(--primary-soft);
    color: var(--primary-text);
  }

  @media (max-width: 900px) {
    .scroll-hint {
      display: flex;
    }

    .month-col {
      min-width: 116px;
      width: 116px;
    }
  }
</style>
