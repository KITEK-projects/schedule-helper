<script lang="ts">
  import type { Snippet } from 'svelte'

  let {
    label,
    title,
    size = 'md',
    disabled = false,
    class: className = '',
    onclick,
    children,
  }: {
    label: string
    title?: string
    size?: 'sm' | 'md'
    disabled?: boolean
    class?: string
    onclick?: (event: MouseEvent) => void
    children?: Snippet
  } = $props()
</script>

<button
  type="button"
  class="btn btn-ghost btn-icon btn-{size} {className}"
  aria-label={label}
  title={title ?? label}
  {disabled}
  {onclick}
>
  {@render children?.()}
</button>
