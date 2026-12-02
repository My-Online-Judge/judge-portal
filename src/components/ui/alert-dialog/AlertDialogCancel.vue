<script setup lang="ts">
import type { AlertDialogCancelProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { AlertDialogCancel } from "reka-ui"
import { cn } from "@/lib/utils"
import { Button } from '@/components/ui/button'

defineOptions({ inheritAttrs: false })
const props = defineProps<AlertDialogCancelProps & { class?: HTMLAttributes["class"]; disabled?: boolean }>()

const delegatedProps = reactiveOmit(props, "class", "disabled")
</script>

<template>
  <AlertDialogCancel v-bind="delegatedProps" as-child>
    <Button v-bind="$attrs" variant="outline" :class="cn('mt-2 sm:mt-0', props.class)" :disabled="disabled"><slot /></Button>
  </AlertDialogCancel>
</template>
