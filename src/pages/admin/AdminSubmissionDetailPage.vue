<template>
    <div class="flex flex-col gap-6">
        <PageHeader title="Submission detail" :breadcrumbs="[{ label: 'Submissions', to: ROUTE_PATH.ADMIN_SUBMISSIONS }, { label: 'Detail', mono: true }]"
            description="Read the judge verdict, inspect each available test and review the submitted source code.">
            <template #actions>
                <Button variant="outline" as-child>
                    <RouterLink :to="ROUTE_PATH.ADMIN_SUBMISSIONS"><ArrowLeft class="size-4" />All submissions</RouterLink>
                </Button>
            </template>
        </PageHeader>

        <div v-if="loading" class="manga-panel rounded-xl border border-border bg-card">
            <Loading variant="progress" text="Loading submission…" />
        </div>
        <div v-else-if="error" class="manga-panel flex flex-col items-center gap-3 rounded-xl border border-border bg-card px-5 py-12 text-center" role="alert">
            <h2 class="font-display text-lg font-semibold">Couldn't load this submission</h2>
            <p class="max-w-prose text-sm text-muted-foreground">Check your connection and try again.</p>
            <Button variant="outline" size="sm" @click="load">Try again</Button>
        </div>
        <div v-else-if="!submission" class="manga-panel flex flex-col items-center gap-3 rounded-xl border border-border bg-card px-5 py-12 text-center" role="status">
            <h2 class="font-display text-lg font-semibold">Submission not found</h2>
            <p class="max-w-prose text-sm text-muted-foreground">It may have been removed, or this link may be incorrect.</p>
            <Button variant="outline" size="sm" as-child><RouterLink :to="ROUTE_PATH.ADMIN_SUBMISSIONS">Back to submissions</RouterLink></Button>
        </div>

        <template v-else>
            <section class="manga-panel rounded-xl border border-border bg-card p-4 sm:p-5" aria-labelledby="submission-summary">
                <div class="flex flex-wrap items-start gap-4">
                    <div class="min-w-0 flex-1">
                        <p class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Submission <span class="font-mono normal-case">#{{ submission.id.slice(0, 8) }}</span></p>
                        <h2 id="submission-summary" class="mt-1 flex flex-wrap items-center gap-2 font-display text-xl text-foreground">
                            <VerdictChip :status="submission.status" />
                            <span>{{ verdictMeta(submission.status).name }}</span>
                        </h2>
                    </div>
                    <Button v-if="canRejudge && isTerminalStatus(submission.status)" variant="outline" size="sm"
                        :disabled="rejudging" @click="rejudge">
                        <RotateCcw class="size-4" />{{ rejudging ? 'Queuing…' : 'Rejudge' }}
                    </Button>
                </div>
                <dl class="mt-5 grid grid-cols-2 gap-x-5 gap-y-4 border-t border-border pt-4 sm:grid-cols-4">
                    <div><dt class="text-xs text-muted-foreground">Problem</dt><dd class="mt-1 font-mono text-sm"><RouterLink :to="{ name: 'ProblemDetail', params: { slug: submission.problemSlug } }" class="text-link hover:underline">{{ submission.problemSlug }}</RouterLink></dd></div>
                    <div><dt class="text-xs text-muted-foreground">Language</dt><dd class="mt-1 text-sm font-medium">{{ submission.language?.name ?? 'Unknown' }}</dd></div>
                    <div><dt class="text-xs text-muted-foreground">CPU time</dt><dd class="mt-1 font-mono text-sm">{{ formatMs(submission.cpuTime) }}</dd></div>
                    <div><dt class="text-xs text-muted-foreground">Memory</dt><dd class="mt-1 font-mono text-sm">{{ formatMem(submission.memory) }}</dd></div>
                    <div class="col-span-2 sm:col-span-4"><dt class="text-xs text-muted-foreground">Submitted</dt><dd class="mt-1 text-sm">{{ formatDateTime(submission.createdAt) }}</dd></div>
                </dl>
            </section>

            <section class="manga-panel rounded-xl border border-border bg-card p-4 sm:p-5" aria-labelledby="verdict-heading">
                <div class="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                    <h2 id="verdict-heading" class="font-display text-lg font-semibold">Test results</h2>
                    <p class="text-sm text-muted-foreground">Select a test to inspect its available details.</p>
                </div>
                <VerdictTiles :submission="submission" />
            </section>

            <section class="manga-panel overflow-hidden rounded-xl border border-border bg-card" aria-labelledby="source-heading">
                <div class="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
                    <div>
                        <h2 id="source-heading" class="font-display text-lg font-semibold">Source code</h2>
                        <p class="mt-0.5 text-xs text-muted-foreground">{{ submission.language?.name ?? 'Unknown language' }} · read only</p>
                    </div>
                    <Button variant="outline" size="sm" :disabled="!submission.sourceCode" @click="copySource">
                        <Check v-if="copied" class="size-4" /><Copy v-else class="size-4" />{{ copied ? 'Copied' : 'Copy code' }}
                    </Button>
                </div>
                <div class="min-h-64">
                    <CodeEditor v-if="submission.sourceCode" :model-value="submission.sourceCode"
                        :language="getMonacoLanguage(submission.language)" :theme="isDark ? 'vs-dark' : 'vs'"
                        :options="{ readOnly: true, minimap: { enabled: false }, scrollBeyondLastLine: false }" height="420px" />
                    <p v-else class="p-5 text-sm text-muted-foreground">Source code is not available for this submission.</p>
                </div>
            </section>
        </template>
    </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { ArrowLeft, Check, Copy, RotateCcw } from 'lucide-vue-next'
import { useClipboard } from '@vueuse/core'
import PageHeader from '@/components/common/PageHeader.vue'
import Loading from '@/components/common/Loading.vue'
import VerdictChip from '@/components/common/VerdictChip.vue'
import VerdictTiles from '@/components/problem/detail/VerdictTiles.vue'
import EditorPlaceholder from '@/components/common/EditorPlaceholder.vue'
import { Button } from '@/components/ui/button'
import submissionService from '@/services/submissionService'
import { useAuthStore } from '@/stores/auth'
import { useTheme } from '@/composables/useTheme'
import { useToast } from '@/composables/useToast'
import { getMonacoLanguage } from '@/utils/editorUtils'
import { formatDateTime } from '@/utils/dateTimeUtils'
import { formatMem, formatMs } from '@/lib/verdictFormat'
import { verdictMeta } from '@/lib/verdict'
import { getErrorMessage } from '@/lib/errorMessage'
import { isTerminalStatus, type Submission } from '@/types/submission'
import { ROUTE_PATH } from '@/constants/routePath'

const CodeEditor = defineAsyncComponent({
    loader: () => import('@/components/common/CodeEditor.vue'),
    loadingComponent: EditorPlaceholder,
    errorComponent: EditorPlaceholder,
    delay: 0,
})
const route = useRoute()
const auth = useAuthStore()
const { isDark } = useTheme()
const { copy } = useClipboard({ legacy: true })
const { success, error: errorToast } = useToast()
const canRejudge = computed(() => auth.hasPermission('submission:rejudge'))
const id = computed(() => String(route.params.id ?? ''))
const submission = ref<Submission | null>(null)
const loading = ref(false)
const error = ref(false)
const rejudging = ref(false)
const copied = ref(false)
let request = 0

async function load() {
    const key = id.value
    const current = ++request
    loading.value = true
    error.value = false
    submission.value = null
    try {
        const response = await submissionService.getSubmissionById(key)
        if (current === request) submission.value = response.data.data
    } catch {
        if (current === request) error.value = true
    } finally {
        if (current === request) loading.value = false
    }
}
watch(id, () => void load(), { immediate: true })

async function rejudge() {
    if (!submission.value || rejudging.value) return
    rejudging.value = true
    try {
        await submissionService.rejudge(submission.value.id)
        success('Submission queued for judging')
        await load()
    } catch (cause) {
        errorToast(getErrorMessage(cause, 'Could not rejudge the submission.'))
    } finally {
        rejudging.value = false
    }
}

async function copySource() {
    if (!submission.value?.sourceCode) return
    await copy(submission.value.sourceCode)
    copied.value = true
    window.setTimeout(() => (copied.value = false), 1400)
}
</script>
