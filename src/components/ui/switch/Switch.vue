<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, onUpdated, ref, useAttrs, watchPostEffect, type HTMLAttributes } from 'vue'
import { useVModel } from '@vueuse/core'
import { useForwardProps, type SwitchRootProps } from 'reka-ui'
import NativeSwitch from './NativeSwitch.vue'
import { loadSakuga } from '@/lib/sakugaLoader'
defineOptions({ inheritAttrs: false })
const props = defineProps<SwitchRootProps & { class?: HTMLAttributes['class'] }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
// Controlled: the parent may refuse a change (it asks first), so keep no local copy of the state.
const value = useVModel(props, 'modelValue', emit, { defaultValue: props.defaultValue ?? false })
const attrs = useAttrs()
// Vue casts absent boolean props to false; forwarding `trueValue: false` would invert the native control.
const forwarded = useForwardProps(props)
const ready = ref(false)
const host = ref<SakugaCheckboxElement>()
let disposed = false
let fieldsetObserver: MutationObserver | undefined
function sync() {
  const element = host.value, button = element?.shadowRoot?.querySelector('button')
  if (!element || !button) return
  if (element.checked !== !!value.value) element.checked = !!value.value
  const label = attrs['aria-label'] ?? [...document.querySelectorAll('label')].find((node) => props.id && node.htmlFor === props.id)?.textContent?.trim() ?? 'Toggle'
  element.setAttribute('label', String(label))
  button.disabled = !!props.disabled || element.matches(':disabled')
  button.setAttribute('aria-required', String(!!props.required))
  element.internals?.setValidity(props.required && !element.checked && !button.disabled ? { valueMissing: true } : {}, props.required && !element.checked && !button.disabled ? 'Please enable this option.' : '', button)
  element.internals?.setFormValue(element.checked ? String(props.value ?? 'on') : null)
}
function activateFromLabel(event: MouseEvent) {
  const element = host.value
  if (element && event.composedPath()[0] === element && !props.disabled && !element.matches(':disabled')) {
    element.shadowRoot?.querySelector<HTMLButtonElement>('button')?.click()
  }
}
// The painted toggle flips itself on click; put it back when the parent kept the old value.
function onChange() {
  value.value = host.value?.checked ?? false
  void nextTick(sync)
}
watchPostEffect(sync)
onUpdated(sync)
onMounted(async () => {
  if (!window.customElements || !HTMLElement.prototype.attachInternals) return
  try {
    await loadSakuga('toggle')
    if (!disposed) {
      ready.value = true; await nextTick(); sync()
      const fieldset = host.value?.closest('form') ?? host.value?.closest('fieldset')
      if (fieldset) { fieldsetObserver = new MutationObserver(sync); fieldsetObserver.observe(fieldset, { attributes: true, subtree: true, attributeFilter: ['disabled'] }) }
    }
  } catch { /* Keep the native switch if its standalone drawing asset is unavailable. */ }
})
onBeforeUnmount(() => { disposed = true; fieldsetObserver?.disconnect() })
</script>
<template>
  <sakuga-toggle v-if="ready && !asChild" ref="host" v-bind="$attrs" :id="id" :name="name" :value.attr="String(props.value ?? 'on')"
    :class="['sakuga-toggle-control', props.class]" :disabled="disabled || undefined" :tabindex="disabled ? -1 : 0"
    :data-state="value ? 'checked' : 'unchecked'" @click="activateFromLabel" @change="onChange" />
  <NativeSwitch v-else v-bind="{ ...forwarded, ...$attrs }" v-model="value"><slot /></NativeSwitch>
</template>
