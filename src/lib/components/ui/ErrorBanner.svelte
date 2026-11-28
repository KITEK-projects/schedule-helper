<script lang="ts">
  import Icon from './Icon.svelte'
  import Button from './Button.svelte'

  let {
    message,
    onRetry,
  }: {
    message: string
    onRetry?: () => void
  } = $props()
</script>

<div class="error-banner" role="alert">
  <Icon name="alert-circle" size={20} />
  <span class="message">{message}</span>
  {#if onRetry}
    <Button variant="secondary" size="sm" onclick={onRetry}>Повторить</Button>
  {/if}
</div>

<style>
  .error-banner {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;
    border: 1px solid var(--danger-border);
    border-radius: var(--radius-md);
    background: var(--danger-soft);
    color: var(--danger);
    font-size: 14px;
  }

  .message {
    flex: 1;
    min-width: 0;
  }
</style>
