<template>
    <section class="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border" :aria-label="`Solution by ${name}`">
        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-border px-3.5 py-2.5 text-sm">
            <RouterLink :to="ROUTE_PATH.ADMIN_SUBMISSION_DETAIL.replace(':id', side.submissionId)"
                class="font-medium break-words text-foreground hover:text-link hover:underline">{{ name }}</RouterLink>
            <span class="text-muted-foreground">{{ side.language }}</span>
        </div>
        <p v-if="loading" role="status" class="p-4 text-sm text-muted-foreground">Loading the solution…</p>
        <div v-else-if="failed" role="alert" class="flex flex-wrap items-center gap-3 p-4 text-sm">
            <span>Couldn't load this solution.</span>
            <Button variant="outline" size="sm" @click="load">Retry</Button>
        </div>
        <!-- Focusable: a keyboard has to be able to scroll it. -->
        <pre v-else tabindex="0" class="max-h-[60vh] min-h-40 overflow-auto bg-code-bg p-3.5 font-mono text-xs leading-relaxed text-foreground">{{ code }}</pre>
    </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Button } from '@/components/ui/button'
import submissionService from '@/services/submissionService'
import { publicName } from '@/lib/publicName'
import { ROUTE_PATH } from '@/constants/routePath'
import type { SimilaritySide } from '@/types/submission'

/** One side of a pair. The parent keys it by submission, so it reads once per mount. */
const props = defineProps<{ side: SimilaritySide }>()

const name = computed(() => publicName({ id: props.side.userId, username: props.side.username }))
const code = ref('')
const loading = ref(false)
const failed = ref(false)
const load = async () => {
    loading.value = true
    failed.value = false
    try {
        code.value = (await submissionService.getSubmissionById(props.side.submissionId)).data.data.sourceCode ?? ''
    } catch {
        failed.value = true
    } finally {
        loading.value = false
    }
}
onMounted(load)
</script>
