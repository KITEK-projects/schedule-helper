<script lang="ts">
  import type { Snippet } from 'svelte'

  let {
    variant = 'neutral',
    class: className = '',
    children,
  }: {
    variant?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'outline'
    class?: string
    children?: Snippet
  } = $props()
</script>

<span class="badge badge-{variant} {className}">{@render children?.()}</span>
