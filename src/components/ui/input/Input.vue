<script setup lang="ts">
import { useAttrs, type HTMLAttributes } from 'vue'
import { useVModel } from '@vueuse/core'
import NativeInput from './NativeInput.vue'
import SakugaInput from '@/components/sakuga/SakugaInput.vue'
defineOptions({ inheritAttrs: false })
const props = defineProps<{ defaultValue?: string | number; modelValue?: string | number; class?: HTMLAttributes['class'] }>()
const emit = defineEmits<{ 'update:modelValue': [value: string | number] }>()
const value = useVModel(props, 'modelValue', emit, { passive: true, defaultValue: props.defaultValue })
const attrs = useAttrs()
const supported = () => ['text', 'email', 'search', 'url', 'tel', 'password'].includes(String(attrs.type ?? 'text'))
</script>
<template>
  <SakugaInput v-if="supported()" v-bind="$attrs" v-model="value" :class="props.class" />
  <NativeInput v-else v-bind="$attrs" v-model="value" :class="props.class" />
</template>
