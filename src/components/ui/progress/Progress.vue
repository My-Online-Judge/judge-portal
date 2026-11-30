<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watchPostEffect, type HTMLAttributes } from 'vue'
import NativeProgress from './NativeProgress.vue'
import { loadSakuga } from '@/lib/sakugaLoader'
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{ modelValue?: number | null; max?: number; class?: HTMLAttributes['class']; indicatorClass?: HTMLAttributes['class'] }>(), { modelValue: 0, max: 100 })
const ready = ref(false)
const host = ref<SakugaProgressElement>()
const fraction = computed(() => props.modelValue == null ? null : Math.max(0, Math.min(1, props.modelValue / (props.max || 100))))
let disposed = false
watchPostEffect(() => { if (fraction.value != null) host.value?.set(fraction.value, window.SakugaFX?.calm) })
onMounted(async () => {
  if (!window.customElements || fraction.value == null) return
  try { await loadSakuga('progress'); if (!disposed) { ready.value = true; await nextTick(); host.value?.set(fraction.value ?? 0, true) } } catch { /* Keep native progress. */ }
})
onBeforeUnmount(() => { disposed = true })
</script>
<template>
  <sakuga-progress v-if="ready && fraction != null" ref="host" v-bind="$attrs" :class="['sakuga-progress-control', props.class]"
    :label="String($attrs['aria-label'] ?? 'Progress')" />
  <NativeProgress v-else v-bind="$attrs" :model-value="modelValue" :max="max" :class="props.class" :indicator-class="indicatorClass" />
</template>
