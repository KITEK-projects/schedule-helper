<script lang="ts">
  import type { Snippet } from 'svelte'
  import Icon from './Icon.svelte'

  let {
    title,
    description,
    icon = 'inbox',
    children,
  }: {
    title: string
    description?: string
    icon?: 'inbox' | 'calendar' | 'book' | 'users' | 'search' | 'graduation-cap'
    children?: Snippet
  } = $props()
</script>

<div class="empty-state">
  <div class="empty-icon"><Icon name={icon} size={28} /></div>
  <h3>{title}</h3>
  {#if description}<p>{description}</p>{/if}
  {#if children}<div class="empty-actions">{@render children()}</div>{/if}
</div>

<style>
  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 56px 24px;
    color: var(--text-muted);
  }

  .empty-icon {
    display: grid;
    place-items: center;
    width: 56px;
    height: 56px;
    margin-bottom: 16px;
    border-radius: 18px;
    background: var(--primary-soft);
    color: var(--primary);
  }

  h3 {
    margin: 0 0 6px;
    font-size: 17px;
    font-weight: 700;
    color: var(--text);
  }

  p {
    margin: 0;
    max-width: 440px;
    font-size: 14px;
    line-height: 1.55;
  }

  .empty-actions {
    margin-top: 18px;
  }
</style>
