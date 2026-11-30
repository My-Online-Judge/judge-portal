<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <tr
    data-slot="table-row"
    :class="cn('border-b border-border hover:bg-muted/70 data-[state=selected]:bg-primary-soft transition-colors motion-reduce:transition-none', props.class)"
  >
    <slot />
  </tr>
</template>
