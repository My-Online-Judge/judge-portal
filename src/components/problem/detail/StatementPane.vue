<template>
    <!-- The statement has the pane to itself: no tabs, one scroll. Submissions live in the console beside the code. -->
    <div class="statement-pane h-full min-w-0 overflow-y-auto bg-card">
        <article :class="['flex max-w-[46rem] flex-col px-5 pb-10 sm:px-6 lg:px-8', compact ? 'gap-4 pt-4' : 'gap-6 pt-6']">
            <ProblemHeader v-if="!compact || problem.tags?.length" :problem="problem" :compact="compact" />
            <ProblemDescription :problem="problem" />
        </article>
    </div>
</template>

<script setup lang="ts">
import ProblemHeader from './ProblemHeader.vue'
import ProblemDescription from './ProblemDescription.vue'
import type { Problem } from '@/types/problem'

defineProps<{ problem: Problem; compact?: boolean }>()
</script>
