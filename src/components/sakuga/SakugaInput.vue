<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, onUpdated, ref, useAttrs, watch, watchPostEffect } from 'vue'
import NativeInput from '@/components/ui/input/NativeInput.vue'
import { loadSakugaInput } from '@/lib/sakugaInputLoader'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{ modelValue?: string | number; disabled?: boolean }>(), { modelValue: '', disabled: false })
const emit = defineEmits<{ 'update:modelValue': [value: string]; change: [event: Event] }>()
const attrs = useAttrs()
const host = ref<SakugaInputElement>()
const fallback = ref<{ $el: HTMLInputElement }>()
const ready = ref(false)
let disposed = false
let composing = false
let available = false
let loading = false
let inputPadding: [string, string] | undefined
let fieldsetObserver: MutationObserver | undefined
let lastEmitted = String(props.modelValue)

const nativeInput = () => host.value?.shadowRoot?.querySelector('input') ?? fallback.value?.$el
function publish(value: string) {
  if (value === lastEmitted) return
  lastEmitted = value
  emit('update:modelValue', value)
}
function syncValidity() {
  const field = host.value?.shadowRoot?.querySelector('input')
  if (field) host.value?.internals?.setValidity(field.validity, field.validationMessage, field)
}
function input(event: Event) {
  if (!composing && !(event as InputEvent).isComposing) { publish(host.value?.value ?? ''); syncValidity() }
}
function sync() {
  const element = host.value
  const field = element?.shadowRoot?.querySelector('input')
  if (!element || !field) return
  if (!composing && field.value !== String(props.modelValue)) element.value = String(props.modelValue)
  for (const name of ['type', 'autocomplete', 'inputmode', 'aria-invalid', 'aria-describedby', 'aria-labelledby', 'title']) {
    const value = attrs[name]
    if (value === undefined) field.removeAttribute(name)
    else field.setAttribute(name, String(value))
  }
  field.disabled = props.disabled || element.matches(':disabled')
  for (const name of ['readonly', 'required', 'multiple']) field.toggleAttribute(name, attrs[name] !== undefined && attrs[name] !== false)
  for (const name of ['minlength', 'maxlength', 'pattern']) {
    if (attrs[name] === undefined) field.removeAttribute(name)
    else field.setAttribute(name, String(attrs[name]))
  }
  for (const [attribute, property] of [['aria-describedby', 'ariaDescribedByElements'], ['aria-labelledby', 'ariaLabelledByElements']]) {
    if (property && property in field) {
      const ids = String(attrs[attribute!] ?? '').split(/\s+/).filter(Boolean)
      Reflect.set(field, property, ids.map((id) => document.getElementById(id)).filter(Boolean))
    }
  }
  const id = String(attrs.id ?? '')
  const label = attrs['aria-label'] ?? attrs.label ?? [...document.querySelectorAll('label')].find((node) => node.htmlFor === id && id)?.textContent?.trim()
  if (label) element.setAttribute('label', String(label))
  const styled = getComputedStyle(element)
  for (const property of ['font-size', 'font-family', 'font-weight']) {
    const value = styled.getPropertyValue(property)
    if (value && value !== '0px') field.style.setProperty(property, value)
  }
  if (inputPadding) { field.style.paddingLeft = inputPadding[0]; field.style.paddingRight = inputPadding[1] }
  const height = styled.height
  if (height && height !== 'auto') field.style.height = height
  element.internals?.setValidity(field.validity, field.validationMessage, field)

}
async function activate() {
  if (ready.value || !available || composing || disposed) return
  const field = nativeInput()
  if (field) { const style = getComputedStyle(field); inputPadding = [style.paddingLeft, style.paddingRight] }
  const focused = !!field && document.activeElement === field
  const selection = field ? [field.selectionStart, field.selectionEnd] : undefined
  ready.value = true
  await nextTick()
  sync()
  const fieldset = host.value?.closest('form') ?? host.value?.closest('fieldset')
  if (fieldset) { fieldsetObserver = new MutationObserver(sync); fieldsetObserver.observe(fieldset, { attributes: true, subtree: true, attributeFilter: ['disabled'] }) }
  const next = nativeInput()
  if (focused && next && !disposed) {
    next.focus()
    if (selection?.[0] != null && selection[1] != null) next.setSelectionRange(selection[0], selection[1])
  }
}
async function ensureLoaded() {
  if (ready.value || loading || !window.customElements || !HTMLElement.prototype.attachInternals) return
  loading = true
  try {
    await loadSakugaInput()
    available = true
    await activate()
  } catch {
    // The native field remains fully usable; another interaction can retry.
  } finally { loading = false }
}
function compositionEnd() {
  composing = false
  publish(nativeInput()?.value ?? '')
  void activate()
}
watch(() => props.modelValue, (value) => { lastEmitted = String(value); sync() }, { flush: 'post' })
watchPostEffect(sync)
onUpdated(sync)
onMounted(() => { void ensureLoaded() })
onBeforeUnmount(() => { disposed = true; fieldsetObserver?.disconnect() })
defineExpose({ focus: () => nativeInput()?.focus(), input: nativeInput })
</script>

<template>
  <sakuga-input v-if="ready" ref="host" v-bind="$attrs" class="sakuga-text-input"
    :label="String($attrs['aria-label'] ?? $attrs.label ?? 'Text')" :disabled="disabled || undefined"
    @input="input" @change="emit('change', $event)"
    @compositionstart="composing = true" @compositionend="compositionEnd" />
  <NativeInput v-else ref="fallback" v-bind="$attrs" class="sakuga-input-fallback" :model-value="modelValue" :disabled="disabled"
    @update:model-value="publish(String($event))" @change="emit('change', $event)"
    @pointerenter="ensureLoaded" @focus="ensureLoaded"
    @compositionstart="composing = true" @compositionend="compositionEnd" />
</template>
