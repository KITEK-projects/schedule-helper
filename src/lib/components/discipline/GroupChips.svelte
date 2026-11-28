<script lang="ts">
  import type { GroupSummary } from '../../domain/schedule'
  import { colorIndex } from '../../domain/color'

  let {
    groups,
    value,
    onChange,
  }: {
    groups: GroupSummary[]
    value: string
    onChange: (group: string) => void
  } = $props()
</script>

{#if groups.length > 1}
  <div class="group-chips" role="group" aria-label="Фильтр по группе">
    <span class="label">Группа</span>
    <div class="chips">
      <button
        type="button"
        class="chip"
        class:active={value === ''}
        aria-pressed={value === ''}
        onclick={() => onChange('')}
      >
        Все группы
      </button>
      {#each groups as group (group.name)}
        {@const color = colorIndex(group.name)}
        <button
          type="button"
          class="chip accent-{color}"
          class:active={value === group.name}
          aria-pressed={value === group.name}
          onclick={() => onChange(group.name)}
        >
          <span class="dot"></span>
          {group.name}
          <span class="count">{group.count}</span>
        </button>
      {/each}
    </div>
  </div>
{/if}

<style>
  .group-chips {
    min-width: 0;
  }

  .label {
    display: block;
    margin-bottom: 7px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.02em;
    color: var(--text-muted);
    text-transform: uppercase;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 32px;
    padding: 0 11px;
    border: 1px solid var(--border);
    border-radius: 999px;
    background: var(--surface);
    color: var(--text-muted);
    font-size: 12px;
    font-weight: 650;
    transition:
      background-color 140ms ease,
      border-color 140ms ease,
      color 140ms ease;
  }

  .chip:hover {
    border-color: var(--border-strong);
    color: var(--text);
  }

  .chip.active {
    border-color: color-mix(in srgb, var(--accent, var(--primary)) 45%, var(--border));
    background: var(--accent-soft, var(--primary-soft));
    color: var(--accent-text, var(--primary-text));
  }

  .dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--accent, var(--primary));
  }

  .count {
    display: inline-grid;
    place-items: center;
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--accent, var(--primary)) 12%, transparent);
    color: var(--accent-text, var(--primary-text));
    font-size: 10px;
    font-weight: 800;
  }
</style>
