<script lang="ts">
  import { onMount } from 'svelte'
  import type { DisplayEntry } from '../../domain/schedule'
  import type { OrdinalInfo } from '../../domain/ordinals'
  import { formatDateLong, formatPair } from '../../domain/format'
  import Icon from '../ui/Icon.svelte'

  let {
    entry,
    ordinals,
    onClose,
  }: {
    entry: DisplayEntry
    ordinals: OrdinalInfo[]
    onClose: () => void
  } = $props()

  let closeButton: HTMLButtonElement | undefined = $state()

  onMount(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButton?.focus()

    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeydown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeydown)
    }
  })
</script>

<div class="modal-root">
  <button
    type="button"
    class="overlay"
    aria-label="Закрыть подробности"
    onclick={onClose}
  ></button>

  <div
    class="dialog"
    role="dialog"
    aria-modal="true"
    aria-labelledby="entry-title"
  >
    <div class="dialog-head">
      <div class="head-text">
        <span class="date">{formatDateLong(entry.date)}</span>
        <h2 id="entry-title">{entry.discipline}</h2>
      </div>
      <button
        type="button"
        class="close"
        aria-label="Закрыть"
        bind:this={closeButton}
        onclick={onClose}
      >
        <Icon name="x" size={18} />
      </button>
    </div>

    <div class="details">
      <div class="detail">
        <span class="detail-label">Пара</span>
        <span class="detail-value">
          {formatPair(entry.lessonNumber)}
          {#if entry.time}<span class="muted"> · {entry.time}</span>{/if}
        </span>
      </div>
      <div class="detail">
        <span class="detail-label">Группа</span>
        <span class="detail-value">{entry.group || '—'}</span>
      </div>
      <div class="detail">
        <span class="detail-label">Преподаватель</span>
        <span class="detail-value">{entry.teachers.join(', ') || '—'}</span>
      </div>
      <div class="detail">
        <span class="detail-label">Тип</span>
        <span class="detail-value">{entry.types.join(', ') || '—'}</span>
      </div>
      <div class="detail">
        <span class="detail-label">Аудитория</span>
        <span class="detail-value">{entry.locations.join(', ') || '—'}</span>
      </div>
      <div class="detail">
        <span class="detail-label">Порядковый номер</span>
        <span class="detail-value">
          {#if ordinals.length === 0}
            <span class="muted">не рассчитан</span>
          {:else if ordinals.length === 1}
            {#if ordinals[0].ordinal !== undefined}
              <span class="ordinal">№ {ordinals[0].ordinal}</span>
            {:else}
              <span class="muted">не рассчитан</span>
            {/if}
          {:else}
            <span class="ordinal-list">
              {#each ordinals as info (info.teacher)}
                <span class="ordinal-item">
                  <span>{info.teacher || '—'}</span>
                  {#if info.ordinal !== undefined}
                    <span class="ordinal">№ {info.ordinal}</span>
                  {:else}
                    <span class="muted">—</span>
                  {/if}
                </span>
              {/each}
            </span>
          {/if}
        </span>
      </div>
    </div>
  </div>
</div>

<style>
  .modal-root {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: grid;
    place-items: center;
    padding: 20px;
  }

  .overlay {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: 0;
    background: var(--overlay);
    backdrop-filter: blur(3px);
  }

  .dialog {
    position: relative;
    z-index: 1;
    width: min(520px, 100%);
    max-height: min(720px, calc(100vh - 40px));
    overflow-y: auto;
    padding: 22px;
    border: 1px solid var(--border);
    border-radius: var(--radius-xl);
    background: var(--surface);
    box-shadow: var(--shadow-lg);
  }

  .dialog-head {
    display: flex;
    align-items: flex-start;
    gap: 16px;
  }

  .head-text {
    flex: 1;
    min-width: 0;
  }

  .date {
    display: block;
    margin-bottom: 5px;
    font-size: 12px;
    font-weight: 700;
    color: var(--text-muted);
    text-transform: capitalize;
  }

  h2 {
    margin: 0;
    font-size: 21px;
    line-height: 1.25;
    letter-spacing: -0.02em;
  }

  .close {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    flex-shrink: 0;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--surface);
    color: var(--text-muted);
  }

  .close:hover {
    background: var(--surface-3);
    color: var(--text);
  }

  .details {
    display: grid;
    gap: 12px;
    margin-top: 22px;
    padding-top: 18px;
    border-top: 1px solid var(--border);
  }

  .detail {
    display: grid;
    grid-template-columns: 150px minmax(0, 1fr);
    gap: 12px;
    align-items: baseline;
  }

  .detail-label {
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--text-faint);
  }

  .detail-value {
    min-width: 0;
    font-size: 14px;
    line-height: 1.45;
    color: var(--text);
  }

  .muted {
    color: var(--text-muted);
  }

  .ordinal {
    display: inline-flex;
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--primary-soft);
    color: var(--primary-text);
    font-weight: 800;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }

  .ordinal-list {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 10px;
  }

  .ordinal-item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  @media (max-width: 520px) {
    .dialog {
      padding: 18px;
    }

    .detail {
      grid-template-columns: 1fr;
      gap: 3px;
    }
  }
</style>
