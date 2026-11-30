<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, onUpdated, ref, useAttrs, watchPostEffect } from 'vue'
import NativeButton from '@/components/ui/button/NativeButton.vue'
import { buttonVariants, type ButtonVariants } from '@/components/ui/button'
import { loadSakuga } from '@/lib/sakugaLoader'
import { cn } from '@/lib/utils'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  variant?: ButtonVariants['variant']
  size?: ButtonVariants['size']
  disabled?: boolean
}>(), { variant: 'default', size: 'default' })
const emit = defineEmits<{ click: [event: MouseEvent] }>()
const attrs = useAttrs()
const host = ref<SakugaButtonElement>()
const ready = ref(!!window.customElements?.get('sakuga-button'))
const fallback = ref<{ $el: HTMLButtonElement }>()
let disposed = false
let copiedAttributes: string[] = []
const controlClasses = () => cn('sakuga-control', buttonVariants({ variant: props.variant, size: props.size }), attrs.class as string)
onMounted(async () => {
  if (!window.customElements) return
  try {
    await loadSakuga('button')
    if (disposed) return
    const focused = document.activeElement === fallback.value?.$el
    ready.value = true
    await nextTick()
    if (focused) host.value?.shadowRoot?.querySelector('button')?.focus()
  } catch { /* The native button remains usable. */ }
})
onBeforeUnmount(() => { disposed = true })
// Host attributes are not automatically exposed to the accessible native shadow button.
function syncAccessibleAttributes() {
  const button = host.value?.shadowRoot?.querySelector('button')
  if (!button) return
  const names = Object.keys(attrs).filter((name) => name.startsWith('aria-') || ['role', 'title', 'name', 'value', 'form'].includes(name))
  for (const name of new Set([...copiedAttributes, ...names])) {
    const value = attrs[name]
    if (value === undefined) button.removeAttribute(name)
    else button.setAttribute(name, String(value))
  }
  copiedAttributes = names
}
watchPostEffect(syncAccessibleAttributes)
onUpdated(syncAccessibleAttributes)
function click(event: MouseEvent) {
  if (props.disabled) { event.preventDefault(); event.stopPropagation(); return }
  // Host clicks (including programmatic activation) must run the upstream button's
  // action and reaction, then emit only the resulting native click.
  if (host.value && event.composedPath()[0] === host.value) {
    event.stopPropagation()
    host.value.shadowRoot?.querySelector<HTMLButtonElement>('button')?.click()
    return
  }
  emit('click', event)
}
defineExpose({ focus: () => (host.value?.shadowRoot?.querySelector('button') ?? fallback.value?.$el)?.focus(), done: (hold?: number) => host.value?.done(hold) })
</script>

<template>
  <sakuga-button v-if="ready" :key="variant === 'default' || variant === 'destructive' ? 'primary' : 'secondary'" ref="host" v-bind="$attrs" :class="controlClasses()"
    :data-variant="variant" :data-size="size" :tabindex="disabled ? -1 : ($attrs.tabindex ?? 0)"
    :variant="variant === 'default' || variant === 'destructive' ? undefined : 'secondary'" :disabled="disabled || undefined"
    @click="click">
    <span class="inline-flex items-center justify-center gap-2"><slot /></span>
  </sakuga-button>
  <NativeButton v-else ref="fallback" v-bind="$attrs" :variant="variant" :size="size" :disabled="disabled" @click="click"><slot /></NativeButton>
</template>
