<script lang="ts">
  import type {
    RemainingPairsRow,
    RemainingPairsTable as RemainingPairsData,
  } from '../../domain/hours'
  import { colorIndex } from '../../domain/color'
  import Icon from '../ui/Icon.svelte'

  type DisplayUnit = 'pairs' | 'hours'

  let {
    table,
    planFor,
    onPlanInput,
    showSemester = true,
    unit = 'pairs',
  }: {
    table: RemainingPairsData
    planFor: (key: string) => number | null
    onPlanInput: (key: string, value: number | null) => void
    showSemester?: boolean
    unit?: DisplayUnit
  } = $props()

  const factor = $derived(unit === 'hours' ? 2 : 1)

  const planTotals = $derived.by(() => {
    let sum = 0
    let filled = 0
    for (const row of table.rows) {
      const plan = planFor(row.key)
      if (plan !== null) {
        sum += plan
        filled += 1
      }
    }
    return { sum, filled, total: table.rows.length }
  })

  const totalRemaining = $derived.by(() => {
    let sum = 0
    for (const row of table.rows) {
      const plan = planFor(row.key)
      if (plan !== null) sum += plan - row.yearPairs
    }
    return sum
  })

  function remainingFor(row: RemainingPairsRow): number | null {
    const plan = planFor(row.key)
    return plan === null ? null : plan - row.yearPairs
  }

  function planDisplay(row: RemainingPairsRow): number | '' {
    const plan = planFor(row.key)
    return plan === null ? '' : plan * factor
  }

  function handlePlanInput(key: string, raw: string): void {
    const trimmed = raw.trim()
    if (trimmed === '') {
      onPlanInput(key, null)
      return
    }

    const value = Number(trimmed)
    if (!Number.isFinite(value)) return
    onPlanInput(key, Math.round(value / factor))
  }

  function remainingText(value: number): string {
    return value < 0 ? `−${Math.abs(value)}` : String(value)
  }

  function remainingClass(value: number): string {
    if (value < 0) return 'over'
    if (value === 0) return 'done'
    return 'ok'
  }
</script>

<div class="scroll-hint">
  <Icon name="arrow-right" size={13} />
  <span>Прокрутите таблицу по горизонтали</span>
</div>

<div class="table-scroll">
  <table class="remaining-table">
    <caption class="sr-only">
      Сколько {unit === 'hours' ? 'часов' : 'пар'} стоит в расписании и сколько осталось
      по каждой дисциплине и группе
    </caption>
    <thead>
      <tr>
        <th scope="col" class="discipline-col">Дисциплина</th>
        <th scope="col" class="group-col">Группа</th>
        {#if showSemester}
          <th scope="col" class="num-col">
            {unit === 'hours' ? 'Часов в семестре' : 'Пар в семестре'}
          </th>
        {/if}
        <th scope="col" class="num-col">
          {unit === 'hours' ? 'Часов в году' : 'Пар в году'}
        </th>
        <th scope="col" class="num-col">
          {unit === 'hours' ? 'Всего часов' : 'Всего пар'}
        </th>
        <th scope="col" class="num-col">Осталось</th>
      </tr>
    </thead>
    <tbody>
      {#each table.rows as row (row.key)}
        {@const remaining = remainingFor(row)}
        {@const remainingValue = remaining === null ? null : remaining * factor}
        <tr>
          <th scope="row" class="discipline-col accent-{colorIndex(row.key)}">
            <span class="disc-dot" aria-hidden="true"></span>
            <span class="disc-name">{row.name}</span>
          </th>
          <td class="group-col">
            <span class="group-pill accent-{colorIndex(row.group)}">
              <span class="group-dot" aria-hidden="true"></span>
              {row.group}
            </span>
          </td>
          {#if showSemester}
            <td class="num-cell">{row.semesterPairs * factor}</td>
          {/if}
          <td class="num-cell">{row.yearPairs * factor}</td>
          <td class="num-cell plan-cell">
            <input
              class="plan-input"
              type="number"
              min="0"
              step={factor}
              inputmode="numeric"
              aria-label="Всего {unit === 'hours'
                ? 'часов'
                : 'пар'}: {row.name}, {row.group}"
              value={planDisplay(row)}
              oninput={(event) =>
                handlePlanInput(row.key, event.currentTarget.value)}
            />
          </td>
          <td class="num-cell">
            {#if remainingValue === null}
              <span class="empty">—</span>
            {:else}
              <span class="remain-pill {remainingClass(remainingValue)}">
                {remainingText(remainingValue)}
              </span>
            {/if}
          </td>
        </tr>
      {/each}
    </tbody>
    <tfoot>
      <tr>
        <th scope="row" class="discipline-col">Итого</th>
        <td class="group-col"></td>
        {#if showSemester}
          <td class="num-cell">{table.totalSemesterPairs * factor}</td>
        {/if}
        <td class="num-cell">{table.totalYearPairs * factor}</td>
        <td class="num-cell">
          {#if planTotals.filled === 0}
            <span class="empty">—</span>
          {:else}
            {planTotals.sum * factor}
          {/if}
        </td>
        <td class="num-cell">
          {#if planTotals.filled === 0}
            <span class="empty">—</span>
          {:else}
            <span class="remain-pill {remainingClass(totalRemaining * factor)}">
              {remainingText(totalRemaining * factor)}
            </span>
          {/if}
        </td>
      </tr>
    </tfoot>
  </table>
</div>

<p class="table-note">
  План сохраняется отдельно для каждой пары «дисциплина + группа». 1 пара = 2
  часа. Остаток = всего {unit === 'hours' ? 'часов' : 'пар'} −
  {unit === 'hours' ? 'часов' : 'пар'} в году; отрицательное значение означает, что
  план перевыполнен.
  {#if planTotals.filled > 0 && planTotals.filled < planTotals.total}
    Заполнено {planTotals.filled} из {planTotals.total}.
  {/if}
</p>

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
    padding: 9px 12px;
    border-bottom: 1px solid var(--border);
    font-size: 13px;
    white-space: nowrap;
  }

  thead th {
    background: var(--surface-2);
    color: var(--text-faint);
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    text-align: right;
  }

  thead .discipline-col,
  thead .group-col {
    text-align: left;
  }

  .discipline-col {
    position: sticky;
    left: 0;
    z-index: 2;
    width: 34%;
    min-width: 230px;
    max-width: 380px;
    text-align: left;
    white-space: normal;
    background: var(--surface);
  }

  thead .discipline-col {
    z-index: 3;
    background: var(--surface-2);
  }

  tbody .discipline-col {
    font-weight: 650;
    line-height: 1.35;
  }

  .disc-dot {
    display: inline-block;
    width: 7px;
    height: 7px;
    margin-right: 8px;
    border-radius: 50%;
    background: var(--accent, var(--border-strong));
    vertical-align: 1px;
  }

  .group-col {
    width: 130px;
    text-align: left;
  }

  .group-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-height: 24px;
    padding: 2px 8px;
    border: 1px solid color-mix(in srgb, var(--accent) 28%, var(--border));
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent-text);
    font-size: 11px;
    font-weight: 700;
  }

  .group-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--accent);
  }

  .num-col,
  .num-cell {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .num-cell {
    font-weight: 650;
  }

  .plan-cell {
    padding-top: 5px;
    padding-bottom: 5px;
  }

  .plan-input {
    width: 82px;
    height: 32px;
    padding: 0 8px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--surface);
    color: var(--text);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  .plan-input:hover {
    border-color: var(--border-strong);
  }

  .plan-input:focus {
    outline: none;
    border-color: var(--primary);
    box-shadow: 0 0 0 3px var(--primary-ring);
  }

  .remain-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 44px;
    min-height: 24px;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }

  .remain-pill.ok {
    background: var(--primary-soft);
    color: var(--primary-text);
  }

  .remain-pill.done {
    background: var(--success-soft);
    color: var(--success);
  }

  .remain-pill.over {
    background: var(--danger-soft);
    color: var(--danger);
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

  tfoot .discipline-col {
    background: var(--surface-2);
  }

  .table-note {
    margin: 0;
    padding: 10px 16px 12px;
    border-top: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-faint);
    font-size: 11px;
    line-height: 1.5;
  }

  @media (max-width: 900px) {
    .scroll-hint {
      display: flex;
    }

    .discipline-col {
      min-width: 200px;
    }
  }
</style>
