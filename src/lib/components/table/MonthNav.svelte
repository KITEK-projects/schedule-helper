<script lang="ts">
  import { app } from '../../state/app.svelte'
  import { formatMonthYear } from '../../domain/format'
  import Icon from '../ui/Icon.svelte'
  import IconButton from '../ui/IconButton.svelte'

  const label = $derived(formatMonthYear(app.monthYear, app.monthIndex))
</script>

<div class="month-nav" aria-label="Выбор месяца">
  <IconButton label="Предыдущий месяц" onclick={() => app.prevMonth()}>
    <Icon name="chevron-left" size={18} />
  </IconButton>
  <div class="label-wrap" aria-live="polite">
    <span class="label">{label}</span>
    <span class="year">учебный год {app.monthAcademicYear.label}</span>
  </div>
  <IconButton label="Следующий месяц" onclick={() => app.nextMonth()}>
    <Icon name="chevron-right" size={18} />
  </IconButton>
</div>

<style>
  .month-nav {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .label-wrap {
    min-width: 178px;
    text-align: center;
  }

  .label {
    display: block;
    font-size: 15px;
    font-weight: 750;
    color: var(--text);
    line-height: 1.2;
  }

  .year {
    display: block;
    margin-top: 2px;
    font-size: 11px;
    color: var(--text-faint);
  }

  @media (max-width: 640px) {
    .label-wrap {
      min-width: 140px;
    }

    .label {
      font-size: 14px;
    }
  }
</style>
