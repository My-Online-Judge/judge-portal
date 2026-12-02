<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch, type HTMLAttributes } from 'vue'
import { TabsList, injectTabsRootContext, type TabsListProps } from 'reka-ui'
import { cn } from '@/lib/utils'
import { loadSakuga } from '@/lib/sakugaLoader'

defineOptions({ inheritAttrs: false })
const props = defineProps<TabsListProps & { class?: HTMLAttributes['class'] }>()
const context = injectTabsRootContext()
const source = ref<{ $el: HTMLElement }>()
const host = ref<SakugaTabsElement>()
const ready = ref(false)
const items = shallowRef<{ value: string; label: string; id: string; panel?: string; disabled: boolean }[]>([])
let observer: MutationObserver | undefined
let disposed = false
const delegated = computed(() => { const { class: _, ...rest } = props; return rest })
const enabled = computed(() => items.value.filter((item) => !item.disabled))
const optionsKey = computed(() => JSON.stringify(enabled.value.map(({ value, label }) => [value, label])))

async function sync() {
  await nextTick()
  const element = host.value
  if (!element) return
  const selected = enabled.value.findIndex((item) => item.value === String(context.modelValue.value))
  if (selected >= 0 && element.selected !== selected) element.selected = selected
  element.shadowRoot?.querySelectorAll<HTMLButtonElement>('[role="tab"]').forEach((button, index) => {
    const item = enabled.value[index]
    if (!item) return
    button.id = `${item.id}-sakuga`
    if (item.panel) {
      button.setAttribute('aria-controls', item.panel)
      const panel = document.getElementById(item.panel)
      if ('ariaControlsElements' in button) Reflect.set(button, 'ariaControlsElements', panel ? [panel] : [])
    }
    button.dataset.state = index === element.selected ? 'active' : 'inactive'
  })
}
function scan() {
  const wasFocused = !!host.value?.shadowRoot?.activeElement
  const next = [...(source.value?.$el.querySelectorAll<HTMLElement>('[role="tab"]') ?? [])].map((node) => ({
    value: node.dataset.sakugaValue ?? '', label: node.textContent?.replace(/\s+/g, ' ').trim() ?? '',
    id: node.id, panel: node.getAttribute('aria-controls') ?? undefined, disabled: node.hasAttribute('disabled'),
  }))
  if (JSON.stringify(next) !== JSON.stringify(items.value)) {
    items.value = next
    void sync().then(() => { if (wasFocused) host.value?.shadowRoot?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus() })
  }
}
function change(event: Event) {
  const detail = (event as CustomEvent<{ value: string }>).detail
  const item = enabled.value.find((option) => option.value === detail?.value)
  if (item) {
    // Sakuga draws the strip; Reka continues to own the existing panel state.
    context.changeModelValue(typeof context.modelValue.value === 'number' ? Number(item.value) : item.value)
  }
  void sync()
}
watch(context.modelValue, () => { void sync() })
onMounted(async () => {
  if (!window.customElements) return
  try {
    await loadSakuga('tabs')
    if (disposed) return
    scan()
    // Manual/vertical activation and disabled tab semantics keep Reka's native controls.
    if (context.activationMode === 'manual' || context.orientation.value === 'vertical') return
    ready.value = true
    await sync()
    if (source.value?.$el) {
      observer = new MutationObserver(scan)
      observer.observe(source.value.$el, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'aria-controls'] })
    }
  } catch { /* The original tabs remain fully usable if the local script fails. */ }
})
onBeforeUnmount(() => { disposed = true; observer?.disconnect() })
</script>

<template>
  <TabsList ref="source" v-bind="{ ...delegated, ...$attrs }" :hidden="ready || undefined" :style="ready ? { display: 'none' } : undefined"
    :class="cn('inline-flex items-center justify-start border-b border-border bg-transparent text-ink-2', props.class)">
    <slot />
  </TabsList>
  <sakuga-tabs v-if="ready" :key="optionsKey" ref="host" v-bind="$attrs" :class="cn('sakuga-tab-list', props.class)"
    :label="String($attrs['aria-label'] ?? 'Sections')" @change="change">
    <option v-for="item in enabled" :key="item.value" :value="item.value">{{ item.label }}</option>
  </sakuga-tabs>
</template>
