<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import type { Client } from '../../domain/schedule'
  import { highlightSegments, rankByName } from '../../domain/search'
  import Icon from '../ui/Icon.svelte'

  let {
    id = 'client-combobox',
    items,
    value,
    label,
    placeholder = 'Начните вводить…',
    loading = false,
    disabled = false,
    onSelect,
  }: {
    id?: string
    items: Client[]
    value: Client | null
    label: string
    placeholder?: string
    loading?: boolean
    disabled?: boolean
    onSelect: (client: Client | null) => void
  } = $props()

  let inputValue = $state('')
  let open = $state(false)
  let highlighted = $state(-1)
  let container: HTMLDivElement | undefined = $state()
  let inputEl: HTMLInputElement | undefined = $state()
  let listEl: HTMLDivElement | undefined = $state()

  const query = $derived(inputValue.trim())
  const pool = $derived(
    query ? rankByName(items, query, 80) : items,
  )
  const groups = $derived(
    pool
      .filter((client) => client.kind === 'group')
      .slice(0, query ? 80 : 20),
  )
  const teachers = $derived(
    pool
      .filter((client) => client.kind === 'teacher')
      .slice(0, query ? 80 : 20),
  )
  const options = $derived([...groups, ...teachers])

  $effect(() => {
    const next = value?.name ?? ''
    if (next !== untrack(() => inputValue)) {
      inputValue = next
    }
  })

  $effect(() => {
    if (!open || highlighted < 0) return
    const element = listEl?.querySelector<HTMLElement>(
      `[data-index="${highlighted}"]`,
    )
    element?.scrollIntoView({ block: 'nearest' })
  })

  onMount(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (
        container &&
        event.target instanceof Node &&
        !container.contains(event.target)
      ) {
        open = false
        highlighted = -1
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  })

  function handleInput(event: Event): void {
    inputValue = (event.currentTarget as HTMLInputElement).value
    open = true
    highlighted = -1
    if (!inputValue.trim()) onSelect(null)
  }

  function choose(client: Client): void {
    inputValue = client.name
    open = false
    highlighted = -1
    onSelect(client)
  }

  function clear(): void {
    inputValue = ''
    open = false
    highlighted = -1
    onSelect(null)
    inputEl?.focus()
  }

  function handleBlur(event: FocusEvent): void {
    const next = event.relatedTarget
    if (next instanceof Node && container?.contains(next)) return
    open = false
    highlighted = -1
    const selectedName = value?.name ?? ''
    if (inputValue !== selectedName) inputValue = selectedName
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!open) {
        open = true
        highlighted = -1
        return
      }
      highlighted = Math.min(highlighted + 1, options.length - 1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      highlighted = Math.max(highlighted - 1, -1)
    } else if (event.key === 'Enter') {
      if (!open) return
      event.preventDefault()
      const target = options[highlighted >= 0 ? highlighted : 0]
      if (target) choose(target)
    } else if (event.key === 'Escape') {
      open = false
      highlighted = -1
      inputValue = value?.name ?? ''
    } else if (event.key === 'Tab') {
      open = false
      highlighted = -1
    }
  }

  function optionId(index: number): string {
    return `${id}-option-${index}`
  }
</script>

<div class="combobox" bind:this={container}>
  <label for={id}>{label}</label>
  <div class="control" class:open>
    <span class="leading"><Icon name="search" size={17} /></span>
    <input
      {id}
      bind:this={inputEl}
      type="text"
      value={inputValue}
      placeholder={loading ? 'Загрузка списка…' : placeholder}
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
      role="combobox"
      aria-expanded={open}
      aria-controls={`${id}-listbox`}
      aria-autocomplete="list"
      aria-activedescendant={highlighted >= 0
        ? optionId(highlighted)
        : undefined}
      {disabled}
      oninput={handleInput}
      onfocus={() => {
        open = true
      }}
      onblur={handleBlur}
      onkeydown={handleKeydown}
    />
    {#if inputValue}
      <button
        type="button"
        class="clear"
        aria-label="Очистить выбор"
        onclick={clear}
      >
        <Icon name="x" size={15} />
      </button>
    {/if}
  </div>

  {#if open}
    <div
      class="dropdown"
      id={`${id}-listbox`}
      role="listbox"
      bind:this={listEl}
    >
      {#if loading}
        <div class="status">Загрузка списка…</div>
      {:else if options.length === 0}
        <div class="status">Ничего не найдено</div>
      {:else}
        {#if groups.length > 0}
          <div class="group-title">Группы</div>
          {#each groups as client, index (client.name)}
            <button
              type="button"
              id={optionId(index)}
              data-index={index}
              class="option"
              class:highlighted={highlighted === index}
              role="option"
              aria-selected={highlighted === index}
              onmouseenter={() => {
                highlighted = index
              }}
              onclick={() => choose(client)}
            >
              <span class="option-icon"><Icon name="users" size={16} /></span>
              <span class="option-name">
                {#each highlightSegments(client.name, inputValue) as segment (segment.text + String(segment.match))}
                  <span class:match={segment.match}>{segment.text}</span>
                {/each}
              </span>
              <span class="option-kind">группа</span>
            </button>
          {/each}
        {/if}

        {#if teachers.length > 0}
          <div class="group-title">Преподаватели</div>
          {#each teachers as client, index (client.name)}
            {@const optionIndex = groups.length + index}
            <button
              type="button"
              id={optionId(optionIndex)}
              data-index={optionIndex}
              class="option"
              class:highlighted={highlighted === optionIndex}
              role="option"
              aria-selected={highlighted === optionIndex}
              onmouseenter={() => {
                highlighted = optionIndex
              }}
              onclick={() => choose(client)}
            >
              <span class="option-icon">
                <Icon name="graduation-cap" size={16} />
              </span>
              <span class="option-name">
                {#each highlightSegments(client.name, inputValue) as segment (segment.text + String(segment.match))}
                  <span class:match={segment.match}>{segment.text}</span>
                {/each}
              </span>
              <span class="option-kind">преподаватель</span>
            </button>
          {/each}
        {/if}
      {/if}
    </div>
  {/if}
</div>

<style>
  .combobox {
    position: relative;
    min-width: 0;
  }

  label {
    display: block;
    margin-bottom: 7px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.02em;
    color: var(--text-muted);
    text-transform: uppercase;
  }

  .control {
    position: relative;
    display: flex;
    align-items: center;
  }

  .leading {
    position: absolute;
    left: 12px;
    display: grid;
    place-items: center;
    color: var(--text-faint);
    pointer-events: none;
  }

  input {
    width: 100%;
    height: 42px;
    padding: 0 38px 0 38px;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--surface);
    color: var(--text);
    transition:
      border-color 140ms ease,
      box-shadow 140ms ease;
  }

  input::placeholder {
    color: var(--text-faint);
  }

  input:hover:not(:disabled) {
    border-color: var(--border-strong);
  }

  input:focus {
    outline: none;
    border-color: var(--primary);
    box-shadow: 0 0 0 3px var(--primary-ring);
  }

  input:disabled {
    background: var(--surface-3);
    cursor: not-allowed;
  }

  .clear {
    position: absolute;
    right: 7px;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: var(--text-faint);
  }

  .clear:hover {
    background: var(--surface-3);
    color: var(--text);
  }

  .dropdown {
    position: absolute;
    z-index: 80;
    top: calc(100% + 6px);
    left: 0;
    right: 0;
    max-height: 340px;
    overflow-y: auto;
    padding: 6px;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: var(--surface);
    box-shadow: var(--shadow-lg);
  }

  .group-title {
    padding: 8px 10px 4px;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--text-faint);
  }

  .option {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 9px 10px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    text-align: left;
  }

  .option:hover,
  .option.highlighted {
    background: var(--primary-soft);
  }

  .option-icon {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    flex-shrink: 0;
    border-radius: 8px;
    background: var(--surface-3);
    color: var(--text-muted);
  }

  .option-name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 14px;
    font-weight: 550;
    color: var(--text);
  }

  .option-name .match {
    color: var(--primary-text);
    font-weight: 800;
    background: color-mix(in srgb, var(--primary) 12%, transparent);
    border-radius: 4px;
  }

  .option-kind {
    flex-shrink: 0;
    font-size: 11px;
    color: var(--text-faint);
  }

  .status {
    padding: 18px 12px;
    text-align: center;
    font-size: 13px;
    color: var(--text-muted);
  }
</style>
