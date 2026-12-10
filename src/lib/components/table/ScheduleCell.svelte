<script lang="ts">
  import type { ClientKind, DisplayEntry } from '../../domain/schedule'
  import type { OrdinalIndex } from '../../domain/ordinals'
  import { formatOrdinalNumbers, getEntryOrdinals } from '../../domain/ordinals'
  import { colorIndex } from '../../domain/color'

  let {
    entries,
    kind,
    ordinalIndex,
    onEntryClick,
  }: {
    entries: DisplayEntry[]
    kind: ClientKind
    ordinalIndex: OrdinalIndex
    onEntryClick: (entry: DisplayEntry) => void
  } = $props()

  function ordinalsFor(entry: DisplayEntry) {
    return getEntryOrdinals(ordinalIndex, entry)
  }

  function ordinalNumbers(entry: DisplayEntry): string | undefined {
    return formatOrdinalNumbers(ordinalsFor(entry))
  }

  function primary(entry: DisplayEntry): string {
    return kind === 'teacher' ? entry.group || 'Без группы' : entry.discipline
  }

  function secondary(entry: DisplayEntry): string {
    return kind === 'teacher'
      ? entry.discipline
      : entry.teachers.filter(Boolean).join(', ') || 'Преподаватель не указан'
  }

  function tooltip(entry: DisplayEntry): string {
    const defined = ordinalsFor(entry).filter(
      (info): info is { teacher: string; ordinal: number } =>
        info.ordinal !== undefined,
    )
    const ordinalLine =
      defined.length <= 1
        ? defined[0]
          ? `занятие № ${defined[0].ordinal}`
          : ''
        : defined
            .map((info) =>
              info.teacher
                ? `${info.teacher} — № ${info.ordinal}`
                : `№ ${info.ordinal}`,
            )
            .join(', ')

    return [
      primary(entry),
      secondary(entry),
      entry.time,
      entry.types.join(', '),
      entry.locations.join(', '),
      ordinalLine,
    ]
      .filter(Boolean)
      .join(' · ')
  }
</script>

<div class="cell-entries">
  {#each entries as entry (entry.key)}
    {@const ordinal = ordinalNumbers(entry)}
    {@const color = colorIndex(
      kind === 'teacher' ? entry.group : entry.discipline,
    )}
    <button
      type="button"
      class="entry accent-{color}"
      title={tooltip(entry)}
      onclick={() => onEntryClick(entry)}
    >
      <span class="entry-top">
        <span class="entry-primary">{primary(entry)}</span>
        {#if ordinal !== undefined}
          <span class="ordinal">№ {ordinal}</span>
        {/if}
      </span>
      <span class="entry-secondary">{secondary(entry)}</span>
      {#if entry.types.length > 0 || entry.locations.length > 0}
        <span class="entry-meta">
          {#if entry.types.length > 0}
            <span>{entry.types.join(' · ')}</span>
          {/if}
          {#if entry.locations.length > 0}
            <span class="location">· {entry.locations.join(', ')}</span>
          {/if}
        </span>
      {/if}
    </button>
  {/each}
</div>

<style>
  .cell-entries {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-height: 48px;
  }

  .entry {
    display: block;
    width: 100%;
    padding: 6px 7px;
    border: 1px solid color-mix(in srgb, var(--accent) 22%, var(--border));
    border-left: 3px solid var(--accent);
    border-radius: 8px;
    background: var(--accent-soft);
    color: var(--text);
    text-align: left;
    overflow: hidden;
    transition:
      transform 120ms ease,
      box-shadow 120ms ease,
      border-color 120ms ease;
  }

  .entry:hover {
    transform: translateY(-1px);
    border-color: color-mix(in srgb, var(--accent) 45%, var(--border));
    box-shadow: var(--shadow-sm);
  }

  .entry-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 5px;
  }

  .entry-primary {
    min-width: 0;
    font-size: 12px;
    font-weight: 750;
    line-height: 1.3;
    color: var(--accent-text);
    display: -webkit-box;
    line-clamp: 2;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .entry-secondary {
    display: -webkit-box;
    line-clamp: 2;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    margin-top: 2px;
    font-size: 11px;
    line-height: 1.35;
    color: var(--text-muted);
  }

  .entry-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
    margin-top: 3px;
    font-size: 10px;
    line-height: 1.3;
    color: var(--text-faint);
  }

  .location {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .ordinal {
    flex-shrink: 0;
    padding: 1px 5px;
    border: 1px solid color-mix(in srgb, var(--accent) 28%, transparent);
    border-radius: 999px;
    background: color-mix(in srgb, var(--accent) 14%, var(--surface));
    color: var(--accent-text);
    font-size: 10px;
    font-weight: 800;
    line-height: 1.4;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
</style>
