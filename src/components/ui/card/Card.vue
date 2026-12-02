<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <div
    data-slot="card"
    :class="
      cn(
        'min-w-0 bg-card text-card-foreground flex flex-col gap-6 rounded-lg border-[1.5px] border-[var(--ink-outline)] shadow-[var(--shadow-sm)] py-6',
        props.class,
      )
    "
  >
    <slot />
  </div>
</template>
