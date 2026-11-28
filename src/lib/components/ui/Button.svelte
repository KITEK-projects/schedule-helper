<script lang="ts">
  import type { Snippet } from 'svelte'

  let {
    variant = 'secondary',
    size = 'md',
    type = 'button',
    disabled = false,
    title,
    class: className = '',
    onclick,
    children,
  }: {
    variant?: 'primary' | 'secondary' | 'ghost'
    size?: 'sm' | 'md'
    type?: 'button' | 'submit' | 'reset'
    disabled?: boolean
    title?: string
    class?: string
    onclick?: (event: MouseEvent) => void
    children?: Snippet
  } = $props()
</script>

<button
  {type}
  {disabled}
  {title}
  class="btn btn-{variant} btn-{size} {className}"
  {onclick}
>
  {@render children?.()}
</button>
