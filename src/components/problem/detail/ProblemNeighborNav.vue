<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import type { Neighbor } from '@/composables/useProblemNeighbors'

const props = defineProps<{ prev: Neighbor | null; next: Neighbor | null }>()

const items = computed(() => [
    { label: 'Previous problem', icon: ChevronLeft, problem: props.prev },
    { label: 'Next problem', icon: ChevronRight, problem: props.next },
])
</script>

<template>
    <nav aria-label="Adjacent problems" class="flex shrink-0 gap-1.5">
        <Button v-for="{ label, icon, problem } in items" :key="label" as-child variant="outline" size="icon"
            class="workspace-page-turn">
            <RouterLink v-if="problem" :to="problem.to" :aria-label="`${label}: ${problem.title}`" :title="problem.title">
                <component :is="icon" class="size-[18px]" aria-hidden="true" />
            </RouterLink>
            <span v-else aria-disabled="true" :aria-label="label" role="link">
                <component :is="icon" class="size-[18px]" aria-hidden="true" />
            </span>
        </Button>
    </nav>
</template>
