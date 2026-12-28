<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, onUpdated, ref, useAttrs, watchPostEffect, type HTMLAttributes } from 'vue'
import { useVModel } from '@vueuse/core'
import { useForwardProps, type CheckboxRootProps } from 'reka-ui'
import NativeCheckbox from './NativeCheckbox.vue'
import { loadSakuga } from '@/lib/sakugaLoader'
defineOptions({ inheritAttrs: false })
const props = defineProps<CheckboxRootProps & { class?: HTMLAttributes['class'] }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean | 'indeterminate'] }>()
const value = useVModel(props, 'modelValue', emit, { passive: true, defaultValue: props.defaultValue ?? false })
const attrs = useAttrs()
// Vue casts absent boolean props to false; forwarding `trueValue: false` would invert the native control.
const forwarded = useForwardProps(props)
const ready = ref(false)
const host = ref<SakugaCheckboxElement>()
let disposed = false
let fieldsetObserver: MutationObserver | undefined
function sync() {
  const element = host.value, field = element?.shadowRoot?.querySelector('input')
  if (!element || !field) return
  if (element.checked !== (value.value === true)) element.checked = value.value === true
  field.indeterminate = value.value === 'indeterminate'
  field.required = !!props.required
  field.disabled = !!props.disabled || element.matches(':disabled')
  element.internals?.setFormValue(element.checked ? String(props.value ?? 'on') : null)
  field.setAttribute('aria-checked', field.indeterminate ? 'mixed' : String(element.checked))
  const label = attrs['aria-label'] ?? [...document.querySelectorAll('label')].find((node) => props.id && node.htmlFor === props.id)?.textContent?.trim()
  if (label) field.setAttribute('aria-label', String(label))
  element.internals?.setValidity(field.validity, field.validationMessage, field)
}
function activateFromLabel(event: MouseEvent) {
  const element = host.value
  if (element && event.composedPath()[0] === element && !props.disabled && !element.matches(':disabled')) {
    element.shadowRoot?.querySelector<HTMLInputElement>('input')?.click()
  }
}
watchPostEffect(sync)
onUpdated(sync)
onMounted(async () => {
  if (!window.customElements || !HTMLElement.prototype.attachInternals) return
  try {
    await loadSakuga('checkbox')
    if (!disposed) {
      ready.value = true; await nextTick(); sync()
      const fieldset = host.value?.closest('form') ?? host.value?.closest('fieldset')
      if (fieldset) { fieldsetObserver = new MutationObserver(sync); fieldsetObserver.observe(fieldset, { attributes: true, subtree: true, attributeFilter: ['disabled'] }) }
    }
  } catch { /* Keep the working native checkbox. */ }
})
onBeforeUnmount(() => { disposed = true; fieldsetObserver?.disconnect() })
</script>
<template>
  <sakuga-checkbox v-if="ready && !asChild" ref="host" v-bind="$attrs" :id="id" :name="name" :value.attr="String(props.value ?? 'on')"
    :class="['sakuga-check-control', props.class]" :disabled="disabled || undefined" :tabindex="disabled ? -1 : 0"
    :data-state="value === 'indeterminate' ? 'indeterminate' : value ? 'checked' : 'unchecked'"
    :data-indeterminate="value === 'indeterminate' || undefined"
    @click="activateFromLabel" @change="value = host?.checked ?? false" />
  <NativeCheckbox v-else v-bind="{ ...forwarded, ...$attrs }" v-model="value"><template #default="slotProps"><slot v-bind="slotProps" /></template></NativeCheckbox>
</template>
