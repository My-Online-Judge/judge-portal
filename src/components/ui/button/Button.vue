<script setup lang="ts">
import { ref, type HTMLAttributes } from 'vue'
import type { PrimitiveProps } from 'reka-ui'
import type { ButtonVariants } from '.'
import NativeButton from './NativeButton.vue'
import SakugaButton from '@/components/sakuga/SakugaButton.vue'
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<PrimitiveProps & {
  variant?: ButtonVariants['variant']; size?: ButtonVariants['size']; class?: HTMLAttributes['class']
}>(), { as: 'button' })
const control = ref<InstanceType<typeof SakugaButton>>()
defineExpose({ done: (hold?: number) => control.value?.done(hold), focus: () => control.value?.focus() })
</script>
<template>
  <NativeButton v-if="asChild || as !== 'button'" v-bind="$attrs" :as="as" :as-child="asChild" :variant="variant" :size="size" :class="props.class"><slot /></NativeButton>
  <SakugaButton v-else ref="control" v-bind="$attrs" :variant="variant" :size="size" :class="props.class"><slot /></SakugaButton>
</template>
