<script lang="ts">
  let {
    width = '100%',
    height = '16px',
    radius = '8px',
    class: className = '',
  }: {
    width?: string
    height?: string
    radius?: string
    class?: string
  } = $props()
</script>

<div
  class="skeleton {className}"
  style:width
  style:height
  style:border-radius={radius}
  aria-hidden="true"
></div>
