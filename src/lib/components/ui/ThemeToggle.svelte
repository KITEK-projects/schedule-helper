<script lang="ts">
import { app } from '../../state/app.svelte'
import IconButton from './IconButton.svelte'
import Icon from './Icon.svelte'

const labels = {
  system: 'системная',
  light: 'светлая',
  dark: 'тёмная',
} as const
</script>

<IconButton
  label={`Тема: ${labels[app.theme]}. Переключить`}
  title={`Тема: ${labels[app.theme]}`}
  onclick={() => app.cycleTheme()}
>
  {#if app.theme === 'system'}
    <Icon name="monitor" size={19} />
  {:else if app.resolvedTheme === 'dark'}
    <Icon name="moon" size={19} />
  {:else}
    <Icon name="sun" size={19} />
  {/if}
</IconButton>
