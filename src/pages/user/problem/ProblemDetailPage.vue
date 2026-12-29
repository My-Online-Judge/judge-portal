<template>
    <div>
        <div v-if="needsLogin" class="flex flex-col items-center gap-3 py-20 text-center">
            <p class="text-sm text-muted-foreground">Log in to open this problem.</p>
            <div class="flex flex-wrap justify-center gap-2">
                <Button size="sm" @click="loginPrompt.request()">Log in</Button>
                <Button variant="secondary" size="sm" as-child>
                    <RouterLink :to="backTo">Back to the contest</RouterLink>
                </Button>
            </div>
        </div>

        <div v-else-if="!error && !contestError && (contestLoading || (problemPending && !canShowWorkspace))" class="flex justify-center py-20">
            <Loading />
        </div>

        <div v-else-if="error || contestError" class="flex flex-col items-center gap-3 py-20 text-center">
            <!-- In a contest a 404 means hidden before the start, removed, or a wrong link: not a failure to retry. -->
            <template v-if="unavailable">
                <p class="text-sm font-semibold text-foreground">This problem is not available</p>
                <p class="text-sm text-muted-foreground">The contest may not have started yet, or the link is wrong.</p>
            </template>
            <template v-else>
                <p class="text-sm font-semibold text-foreground">Couldn't load this problem</p>
                <p class="text-sm text-muted-foreground">The judge did not answer. Try again, or go back to the list.</p>
            </template>
            <div class="flex flex-wrap justify-center gap-2">
                <Button v-if="!unavailable" size="sm" data-test="retry" @click="retry">Try again</Button>
                <Button variant="secondary" size="sm" as-child>
                    <RouterLink :to="backTo">{{ contestSlug ? 'Back to the contest' : 'Back to problems' }}</RouterLink>
                </Button>
            </div>
        </div>

        <template v-else-if="problem && canShowWorkspace">
            <!-- Desktop: the workspace's own bar, the way back and on to the next problem, Run and Submit. -->
            <div v-if="isDesktop" class="-mt-2 mb-4 flex min-h-10 items-center gap-4">
                <nav aria-label="Breadcrumb" class="flex min-w-0 items-center gap-1.5 text-sm">
                    <RouterLink :to="backTo"
                        class="shrink-0 rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50">
                        {{ backLabel }}
                    </RouterLink>
                    <ChevronRight class="size-3.5 shrink-0 text-muted-foreground/70" aria-hidden="true" />
                    <span class="truncate font-semibold text-foreground" aria-current="page">{{ crumbTitle }}</span>
                </nav>
                <ProblemNeighborNav :prev="prev" :next="next" />
                <span v-if="problemPending" role="status" class="shrink-0 text-muted-foreground">
                    <LoaderCircle class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    <span class="sr-only">Loading problem</span>
                </span>
                <span class="flex-1" />
                <!-- Run and Submit render in here (SolvePane and ProblemSubmit). -->
                <div :id="ACTIONS_ID" :inert="problemPending" class="flex shrink-0 items-center gap-2" />
            </div>

            <!-- Phone: a compact head with the title and limits, then the Problem | Code | Result switch. -->
            <div v-else class="-mt-2 mb-4 flex min-w-0 flex-col gap-3">
                <div class="flex items-center gap-1">
                    <RouterLink :to="backTo" :aria-label="`Back to ${backLabel}`"
                        class="-ml-2.5 grid size-11 shrink-0 place-items-center rounded-lg text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                        <ChevronLeft class="size-5" aria-hidden="true" />
                    </RouterLink>
                    <div class="min-w-0 flex-1">
                        <h1 class="line-clamp-2 break-words text-base leading-tight font-bold text-foreground">{{ problem.title }}</h1>
                        <p class="meta-strip workspace-mobile-meta text-xs text-muted-foreground">
                            <span :class="difficultyInk">{{ getLevelInfo(problem.hardnessLevel).text }}</span>
                            <span>{{ limitTime }}</span>
                            <span>{{ problem.memoryLimit }} MB</span>
                        </p>
                    </div>
                    <span v-if="problemPending" role="status" class="shrink-0 text-muted-foreground">
                        <LoaderCircle class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                        <span class="sr-only">Loading problem</span>
                    </span>
                    <ProblemNeighborNav v-if="prev || next" :prev="prev" :next="next" />
                    <ProblemStatsDialog :problem="problem">
                        <Button variant="ghost" type="button" aria-label="Problem statistics" aria-haspopup="dialog" :disabled="problemPending"
                            class="-mr-2.5 grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                            <ChartColumn class="size-[18px]" aria-hidden="true" />
                        </Button>
                    </ProblemStatsDialog>
                </div>
                <div role="tablist" aria-label="View" :inert="problemPending" class="workspace-view-tabs"
                    @keydown="onViewKeydown">
                    <button v-for="v in mobileViews" :id="`problem-view-tab-${v.key}`" :key="v.key" type="button"
                        role="tab" :aria-selected="mobileView === v.key"
                        :aria-controls="v.key === 'problem' ? 'problem-view-problem' : 'problem-view-code'"
                        :tabindex="mobileView === v.key ? 0 : -1"
                        class="workspace-view-tab"
                        @click="mobileView = v.key">
                        {{ v.label }}
                        <span v-if="v.key === 'result' && lastMeta" :class="['console-badge', `v-${lastMeta.tone}`]">{{ lastMeta.code }}</span>
                    </button>
                </div>
            </div>

            <!-- In a contest that is not running, submissions are practice: say so above the editor. -->
            <p v-if="contestNote" role="status"
                class="mb-3 flex items-center gap-2 rounded-lg bg-warning-soft px-3.5 py-2.5 text-sm text-warning-ink">
                <Info class="size-4 shrink-0" aria-hidden="true" />
                {{ contestNote }}
            </p>

            <!-- 900 px and up: statement | editor over console, three cards split by draggable gaps -->
            <div v-if="isDesktop" :inert="problemPending" :aria-busy="problemPending || undefined"
                class="h-[calc(100dvh-7.75rem)] min-h-[560px] min-w-0" :class="{ 'opacity-60': problemPending }">
                <ResizablePanelGroup direction="horizontal" auto-save-id="problem-detail-split">
                    <ResizablePanel ref="statementPanel" :default-size="SPLIT_DEFAULT" :min-size="28">
                        <!-- While this page's submission is judged the statement recedes a step: the verdict is the
                             loudest object (PRODUCT.md). -->
                        <section id="problem-pane-problem" aria-label="Problem" :data-judging="judging || undefined"
                            :class="[
                                'h-full overflow-hidden manga-panel rounded-xl border border-border bg-card transition-opacity duration-[220ms] ease-[var(--ease-out)] motion-reduce:transition-none',
                                judging ? 'opacity-70' : '',
                            ]" />
                    </ResizablePanel>
                    <WorkspaceHandle aria-label="Resize panes" @dblclick="resetSplit"
                        @keydown.enter.prevent="resetSplit" />
                    <ResizablePanel :default-size="100 - SPLIT_DEFAULT" :min-size="34">
                        <section id="problem-pane-code" aria-label="Code" class="h-full min-w-0" />
                    </ResizablePanel>
                </ResizablePanelGroup>
            </div>

            <!-- Narrower: one view at a time. Both slots stay mounted, so the editor, the console and its verdict
                 stream survive the switch. -->
            <div v-else :inert="problemPending" :aria-busy="problemPending || undefined" :class="{ 'opacity-60': problemPending }">
                <div class="h-[calc(100dvh-13.5rem)] min-h-[420px]">
                    <div v-show="mobileView === 'problem'" id="problem-view-problem" role="tabpanel"
                        aria-labelledby="problem-view-tab-problem"
                        class="h-full overflow-hidden manga-panel rounded-xl border border-border bg-card" />
                    <div v-show="mobileView !== 'problem'" id="problem-view-code" role="tabpanel"
                        :aria-labelledby="`problem-view-tab-${mobileView}`" class="h-full min-w-0" />
                </div>
                <!-- The bar pinned to the bottom: on the statement, the last verdict and the way to the editor;
                     on the code and its result, Run and Submit. Full width, above the safe area. -->
                <div ref="submitBarEl"
                    class="sticky bottom-0 z-30 -mx-4 border-t border-border bg-card pb-[env(safe-area-inset-bottom,0px)] md:-mx-6">
                    <div v-show="mobileView === 'problem'" class="flex items-center gap-2.5 px-4 py-3 md:px-6">
                        <Button variant="ghost" v-if="lastMeta" type="button"
                            class="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-lg text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                            @click="mobileView = 'result'">
                            <span :class="['console-badge h-5 text-xs', `v-${lastMeta.tone}`]">{{ lastMeta.code }}</span>
                            <span class="truncate text-sm">
                                <b v-if="lastTests" class="tabular font-semibold">{{ lastTests }}</b>
                                <span class="text-muted-foreground">{{ lastTests ? ', last submission' : 'Last submission' }}</span>
                            </span>
                        </Button>
                        <span v-else class="flex-1" />
                        <Button class="h-11 gap-2 px-[18px]" @click="mobileView = 'code'">
                            <CodeXml class="size-4" aria-hidden="true" />
                            Write code
                        </Button>
                    </div>
                    <div v-show="mobileView !== 'problem'" :id="MOBILE_ACTIONS_ID"
                        class="flex items-center justify-end gap-2 px-4 py-3 md:px-6" />
                </div>
            </div>

            <!-- One statement pane and one solve pane serve both layouts. Crossing 900 px moves them into the other
                 layout's slots instead of mounting new ones, so typed code, the console and its stream survive.
                 Another problem gets a fresh solve pane: its own editor, console and submissions. -->
            <Teleport defer :to="isDesktop ? '#problem-pane-problem' : '#problem-view-problem'">
                <StatementPane :key="slug" :problem="problem" :compact="!isDesktop" />
            </Teleport>
            <Teleport defer :to="isDesktop ? '#problem-pane-code' : '#problem-view-code'">
                <SolvePane :key="`${slug}:${authStore.user?.id ?? ''}`" :slug="slug" :actions-to="isDesktop ? `#${ACTIONS_ID}` : `#${MOBILE_ACTIONS_ID}`"
                    :view="isDesktop ? undefined : mobileView === 'result' ? 'result' : 'code'"
                    :sample-input="problem.sampleInput" :sample-output="problem.sampleOutput"
                    :contest-slug="submitContestSlug" :disabled-reason="disabledReason"
                    @judged="refreshStats" @contest-not-running="onContestNotRunning" @last="lastSubmission = $event"
                    @judging="judging = $event" />
            </Teleport>
        </template>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, shallowRef, watch, watchEffect, onBeforeUnmount, onMounted, provide } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { useElementSize, useMediaQuery } from '@vueuse/core'
import { ChartColumn, ChevronLeft, ChevronRight, CodeXml, Info, LoaderCircle } from 'lucide-vue-next'
import { ResizablePanelGroup, ResizablePanel } from '@/components/ui/resizable'
import WorkspaceHandle from '@/components/problem/detail/WorkspaceHandle.vue'
import StatementPane from '@/components/problem/detail/StatementPane.vue'
import ProblemStatsDialog from '@/components/problem/detail/ProblemStatsDialog.vue'
import ProblemNeighborNav from '@/components/problem/detail/ProblemNeighborNav.vue'
import { useProblemNeighbors } from '@/composables/useProblemNeighbors'
import { verdictMeta } from '@/lib/verdict'
import { getLevelInfo, type Problem } from '@/types/problem'
import type { Submission } from '@/types/submission'
import { refreshStatsUntilChanged } from '@/lib/problemStats'
import { SHOW_CONSOLE } from '@/lib/consoleReveal'
import SolvePane from '@/components/problem/detail/SolvePane.vue'
import Loading from '@/components/common/Loading.vue'
import { Button } from '@/components/ui/button'
import { ROUTE_PATH } from '@/constants/routePath'
import { useFetch } from '@/composables/useFetch'
import problemService from '@/services/problemService'
import { useContestMessages } from '@/composables/useContestMessages'
import { useVirtualRun } from '@/composables/useVirtualRun'
import contestService from '@/services/contestService'
import { useAuthStore } from '@/stores/auth'
import { ensureFreshSession } from '@/api/refreshSession'
import { useLoginPrompt } from '@/composables/useLoginPrompt'
import { formatContestDate, serverOffsetMs } from '@/lib/contestTime'
import type { ContestDetail } from '@/types/contest'

const route = useRoute()
const authStore = useAuthStore()

// Two routes render this page: /problems/:slug, and /contests/:contestSlug/problems/:label (contest mode), which reads
// the problem through the contest. Navigating between them reuses this component, so everything follows the route.
const contestSlug = computed(() => (route.params.contestSlug as string | undefined) ?? '')
const label = computed(() => (route.params.label as string | undefined) ?? '')
const practiceSlug = computed(() => (route.params.slug as string | undefined) ?? '')
const routeKey = computed(() => (contestSlug.value ? `contest:${contestSlug.value}/${label.value}` : `problem:${practiceSlug.value}`))

const fetchProblem = (signal: AbortSignal) =>
    contestSlug.value
        ? contestService.getProblem(signal, contestSlug.value, label.value)
        : problemService.getProblemBySlug(signal, practiceSlug.value)

// Keep the current workspace on screen during a same-scope navigation. The displayed
// problem, route label and editor key are swapped together once the new data arrives.
const workspace = shallowRef<{ key: string; contest: string; label: string; slug: string; problem: Problem } | null>(null)
const problem = computed(() => workspace.value?.problem ?? null)
const canShowWorkspace = computed(() => workspace.value?.contest === contestSlug.value)

const isDesktop = useMediaQuery('(min-width: 900px)')

// Desktop split. Double-click or Enter on the divider puts it back to the default; reka keeps the arrow keys.
const SPLIT_DEFAULT = 44
const statementPanel = ref<{ resize: (size: number) => void } | null>(null)
const resetSplit = () => statementPanel.value?.resize(SPLIT_DEFAULT)

// Narrow screens: the Problem | Code | Result switch (a tablist; arrows, Home and End move between them).
type MobileView = 'problem' | 'code' | 'result'
const mobileView = ref<MobileView>('problem')
const mobileViews = [
    { key: 'problem' as const, label: 'Problem' },
    { key: 'code' as const, label: 'Code' },
    { key: 'result' as const, label: 'Result' },
]
// The console is the Result view; a submit, a run or the verdict toast's View switches there.
provide(SHOW_CONSOLE, () => {
    if (!isDesktop.value) mobileView.value = 'result'
})

// Desktop's Run and Submit, and the phone's pinned bar for them.
const ACTIONS_ID = 'problem-actions'
const MOBILE_ACTIONS_ID = 'problem-actions-mobile'

// The reader's latest submission, for the phone's Result tab and pinned bar.
const lastSubmission = ref<Submission | null>(null)
// This page's own submission is being judged (SolvePane says so): the statement recedes meanwhile.
const judging = ref(false)
const lastMeta = computed(() => (lastSubmission.value ? verdictMeta(lastSubmission.value.status) : null))
const lastTests = computed(() => {
    const rows = lastSubmission.value?.details
    return rows?.length ? `${rows.filter((r) => r.result === 0).length}/${rows.length}` : ''
})

const DIFFICULTY_INK: Record<number, string> = { 1: 'text-success-ink', 2: 'text-warning-ink', 3: 'text-destructive-ink' }
const difficultyInk = computed(() => DIFFICULTY_INK[problem.value?.hardnessLevel ?? 0] ?? '')
const limitTime = computed(() => `${Number(((problem.value?.timeLimit || 0) / 1000).toFixed(2))} s`)
const onViewKeydown = (e: KeyboardEvent) => {
    const at = mobileViews.findIndex((v) => v.key === mobileView.value)
    const moves: Record<string, number> = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: mobileViews.length - 1 }
    const next = moves[e.key]
    if (next === undefined) return
    e.preventDefault()
    const view = mobileViews[(next + mobileViews.length) % mobileViews.length]!
    mobileView.value = view.key
    document.getElementById(`problem-view-tab-${view.key}`)?.focus()
}

// The pinned submit bar covers the bottom of the screen, so lift the toasts above it while it is shown.
const submitBarEl = ref<HTMLElement | null>(null)
const { height: submitBarHeight } = useElementSize(submitBarEl)
const rootStyle = document.documentElement.style
watchEffect(() => {
    if (!isDesktop.value && submitBarHeight.value > 0) {
        rootStyle.setProperty('--toast-offset', `${Math.round(submitBarHeight.value)}px`)
    } else {
        rootStyle.removeProperty('--toast-offset')
    }
})
onBeforeUnmount(() => rootStyle.removeProperty('--toast-offset'))

const {
    data: fetchedProblem,
    isLoading,
    error,
    execute,
    abort,
} = useFetch(fetchProblem, {
    immediate: false,
    transform: (res) => res.data,
})
const problemPending = computed(() => isLoading.value || workspace.value?.key !== routeKey.value)

// A contest's problems are for signed-in readers: a signed-out visitor gets the header's login dialog, and the problem
// once signed in (the Google sign-in comes back to this page, or a login in place re-runs this).
const loginPrompt = useLoginPrompt()
const needsLogin = ref(false)
// A newer load (the route changed) or leaving the page drops a load still waiting for the session.
let loadSeq = 0
const loadProblem = async () => {
    const mine = ++loadSeq
    const key = routeKey.value
    abort()
    error.value = null
    // Wait for the session first: right after a reload the header's /auth/me (and the interceptor's refresh of a lapsed
    // cookie) may still be on its way. The problem read is public and answers a lapsed cookie as anonymous, so an
    // editor's draft would be a 404: a signed-in reader makes the session fresh before it.
    await authStore.ensureLoaded()
    if (mine !== loadSeq || key !== routeKey.value) return
    if (contestSlug.value && !authStore.user) {
        needsLogin.value = true
        loginPrompt.request()
        return
    }
    if (authStore.user) await ensureFreshSession()
    if (mine !== loadSeq || key !== routeKey.value) return
    needsLogin.value = false
    await execute()
    if (mine !== loadSeq || key !== routeKey.value || error.value || !fetchedProblem.value) return

    if (workspace.value?.key !== key) {
        mobileView.value = 'problem'
        lastSubmission.value = null
        judging.value = false
    }
    workspace.value = {
        key,
        contest: contestSlug.value,
        label: label.value,
        slug: contestSlug.value ? fetchedProblem.value.problemSlug : practiceSlug.value,
        problem: fetchedProblem.value,
    }
}
onMounted(loadProblem)
onBeforeUnmount(() => loadSeq++)
watch(
    () => authStore.user?.id,
    (id) => {
        if (!id || !needsLogin.value) return
        void loadProblem()
        void loadContest() // what it says of the reader (registered, a virtual contest) is known only now
    },
)

// The problem's own slug: the editor's drafts and the submissions list are kept by it, in a contest too.
const slug = computed(() => workspace.value?.slug ?? '')

// --- Contest mode: the contest's phase decides how a submission counts ---
const contest = shallowRef<ContestDetail | null>(null)
const contestLoading = ref(false)
const contestError = ref<unknown>(null)
const contestOffsetMs = ref(0)
/** The reader takes this finished contest as a virtual one right now: the judge takes the submissions for it. */
const virtualRunning = useVirtualRun(() => contest.value?.virtualRun, contestOffsetMs)
let contestSeq = 0
let contestRead: AbortController | null = null

// Read on entry, and again when a submit finds the contest no longer running. A failed re-read keeps the last answer.
// True when this read landed.
const loadContest = async (): Promise<boolean> => {
    const mine = ++contestSeq
    contestRead?.abort()
    contestRead = null
    if (!contestSlug.value) {
        contest.value = null
        contestError.value = null
        contestLoading.value = false
        return false
    }
    if (!contest.value) contestLoading.value = true
    const ctl = new AbortController()
    contestRead = ctl
    try {
        // The read is public and answers a lapsed session as anonymous, which has no virtual contest.
        await authStore.ensureLoaded()
        if (mine !== contestSeq) return false
        if (authStore.user) await ensureFreshSession()
        if (mine !== contestSeq) return false
        const res = await contestService.get(ctl.signal, contestSlug.value)
        if (mine !== contestSeq) return false
        contestOffsetMs.value = serverOffsetMs(res.data.data.serverTime, Date.now())
        contest.value = res.data.data
        contestError.value = null
        return true
    } catch (err) {
        if (mine !== contestSeq) return false
        if (!contest.value) contestError.value = err
        return false
    } finally {
        if (contestRead === ctl) contestRead = null
        if (mine === contestSeq) contestLoading.value = false
    }
}
void loadContest()
onBeforeUnmount(() => {
    contestSeq++
    contestRead?.abort()
})

// The judge refused a contest submission: the contest ended or was unpublished while the page was open. Submissions are
// practice from then on, even when the re-read fails or (a draft now) is a 404; a re-read that finds the contest
// published and running again takes them for the contest again.
const contestStopped = ref(false)
const onContestNotRunning = async () => {
    contestStopped.value = true
    const landed = await loadContest()
    if (landed && takesSubmissions.value) contestStopped.value = false
}

// Try again reads whatever failed: the problem, the contest, or both.
const retry = () => {
    if (error.value) void loadProblem()
    if (contestError.value) void loadContest()
}

const isNotFound = (err: unknown) => (err as { response?: { status?: number } } | null)?.response?.status === 404
const unavailable = computed(() => !!contestSlug.value && (isNotFound(error.value) || isNotFound(contestError.value)))

const INACTIVE = 0
const takesSubmissions = computed(() =>
    contest.value?.status === 'PUBLISHED' && (contest.value.phase === 'RUNNING' || virtualRunning.value))
// Only a published contest that is running (or taken as a virtual one) takes the submission; after the end, before the start or in a draft (both
// seen by editors only) it is practice, so a draft never loops on the judge's "not running" refusal.
const submitContestSlug = computed(() =>
    !contestStopped.value && takesSubmissions.value ? contestSlug.value : undefined,
)
const contestNote = computed(() => {
    if (submitContestSlug.value && virtualRunning.value) {
        return `Virtual contest until ${formatContestDate(contest.value!.virtualRun!.endsAt)}: submissions score in your own standings.`
    }
    if (contest.value?.phase === 'ENDED') return 'Practice: this contest has ended, so submissions do not count.'
    if (contest.value?.status === 'DRAFT') return 'Preview: this contest is a draft, so submissions do not count.'
    if (contest.value?.phase === 'UPCOMING') return 'Preview: this contest has not started, so submissions do not count.'
    if (contestStopped.value) return 'Practice: this contest is no longer running, so submissions do not count.'
    return null
})
// Announcements and answers reach a contestant here too, as toasts. The contest page shows them all.
useContestMessages({
    slug: computed(() => (contestSlug.value && authStore.user && contest.value?.phase === 'RUNNING' ? contestSlug.value : '')),
    live: computed(() => true),
    canManage: computed(() => authStore.hasPermission('contest:update')),
    // A new tab: the editor's page keeps its console and stream.
    action: () => ({ label: 'Open', onClick: () => window.open(`${ROUTE_PATH.CONTESTS}/${contestSlug.value}?tab=messages`, '_blank', 'noopener') }),
})

// A contest may hold an unpublished problem: once the contest is over, only problem editors may still submit to it.
const disabledReason = computed(() =>
    (contest.value?.phase === 'ENDED' || contestStopped.value) &&
    !submitContestSlug.value &&
    problem.value?.status === INACTIVE &&
    !authStore.hasPermission('problem:update')
        ? 'This problem opens for practice when an admin makes it public.'
        : undefined,
)

const backTo = computed(() => (contestSlug.value ? `${ROUTE_PATH.CONTESTS}/${contestSlug.value}` : ROUTE_PATH.PROBLEM))
const backLabel = computed(() => (contestSlug.value ? (contest.value?.title ?? 'Contest') : 'Problems'))
const crumbTitle = computed(() => (contestSlug.value ? `${workspace.value?.label ?? ''}. ${problem.value?.title ?? ''}` : (problem.value?.title ?? '')))

// The problems before and after this one, for the arrows beside the breadcrumb.
const { prev, next } = useProblemNeighbors({ contestSlug, label, slug: practiceSlug, contest })

watch(routeKey, loadProblem)
watch(contestSlug, () => {
    contest.value = null
    contestStopped.value = false
    void loadContest()
})

// The statistics (meta-bar chips, stats dialog) come with the problem, fetched once on load. Once a submission has its
// verdict, fetch them again in the background — no loading state — and replace only those fields.
const refreshStats = async () => {
    const current = workspace.value
    const mine = loadSeq
    if (current?.key !== routeKey.value) return
    const fresh = await refreshStatsUntilChanged(
        async () => (await fetchProblem(new AbortController().signal)).data.data,
        current.problem.totalSubmission ?? 0,
    )
    if (fresh && mine === loadSeq && workspace.value?.key === routeKey.value) {
        workspace.value = {
            ...workspace.value,
            problem: {
                ...workspace.value.problem,
                totalSubmission: fresh.totalSubmission,
                acceptedSubmission: fresh.acceptedSubmission,
                statisticInfo: fresh.statisticInfo,
            },
        }
    }
}
</script>
