<template>
    <!-- Ctrl/Cmd+Enter anywhere in the pane submits. Inside the editor Monaco handles the keys itself
         (ProblemSubmit registers the same shortcut there) and stops them before they get here. -->
    <div :class="focused ? 'fixed inset-0 z-40 bg-background p-3 md:p-4' : 'h-full min-h-0'" :data-focused="focused || undefined"
        @keydown="onKeydown">
        <ResizablePanelGroup direction="vertical" auto-save-id="problem-solve-split">
            <ResizablePanel :default-size="EDITOR_SPLIT" :min-size="25"
                :class="view === 'result' ? '!hidden' : view === 'code' ? '!flex-[1_1_0%]' : ''">
                <section aria-label="Editor" class="h-full min-w-0 overflow-hidden manga-panel rounded-xl border border-border bg-card">
                    <ProblemSubmit ref="submitRef" :languages="languages || undefined" :problem-slug="slug"
                        :actions-to="actionsTarget" :contest-slug="contestSlug" :disabled-reason="disabledReason"
                        :focused="focused" @success="onSubmit" @contest-not-running="emit('contest-not-running')"
                        @toggle-focus="focused = !focused" />
                </section>
            </ResizablePanel>
            <WorkspaceHandle aria-label="Resize console" class="manga-stack-handle" :class="view ? '!hidden' : ''" />
            <ResizablePanel ref="consolePanel" :default-size="100 - EDITOR_SPLIT" :min-size="16" collapsible
                :collapsed-size="COLLAPSED_SIZE" :class="view === 'code' ? '!hidden' : view === 'result' ? '!flex-[1_1_0%]' : consoleCollapsed ? 'min-h-15' : ''"
                @collapse="consoleCollapsed = true" @expand="consoleCollapsed = false">
                <section aria-label="Console" class="workspace-console manga-panel h-full min-w-0 overflow-hidden">
                    <Tabs v-model="tab" class="flex h-full min-h-0 flex-col gap-0">
                        <div class="flex min-h-14 flex-none flex-col gap-1.5 px-2.5 pt-1.5">
                            <div class="flex h-10 items-center gap-1.5">
                                <TabsList class="h-auto items-center gap-0.5 border-b-0 bg-transparent p-0">
                                    <TabsTrigger v-for="t in tabs" :key="t.value" :value="t.value"
                                        :data-test="`console-tab-${t.value}`" class="gap-2 px-3 text-sm">
                                        {{ t.label }}
                                        <span v-if="t.value === 'result' && resultMeta" :class="['console-badge', `v-${resultMeta.tone}`]">
                                            <span v-if="resultBusy" class="size-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none" aria-hidden="true" />
                                            <template v-else>{{ resultMeta.code }}</template>
                                            <span class="sr-only">, {{ resultMeta.name }}</span>
                                        </span>
                                        <span v-if="t.value === 'submissions' && submissionCount" class="console-badge neutral"
                                            data-test="submission-count">{{ submissionCount }}</span>
                                    </TabsTrigger>
                                </TabsList>
                                <span class="flex-1" />
                                <!-- In focus mode the page's action bar is covered: Run and Submit move in here. -->
                                <div v-if="focused" :id="FOCUS_ACTIONS_ID" class="flex items-center gap-2 self-center" />
                                <Button variant="ghost" size="icon-sm" class="self-center text-muted-foreground"
                                    :class="view ? 'hidden' : ''"
                                    :aria-label="consoleCollapsed ? 'Expand the console' : 'Collapse the console'"
                                    :aria-expanded="!consoleCollapsed" @click="toggleConsole">
                                    <ChevronUp v-if="consoleCollapsed" />
                                    <ChevronDown v-else />
                                </Button>
                            </div>
                            <p class="truncate px-3 pb-1 text-xs text-muted-foreground" aria-live="polite" data-test="console-tab-hint">
                                {{ activeTabHint }}
                            </p>
                        </div>
                        <div class="min-h-0 min-w-0 flex-1 overflow-y-auto" :class="{ invisible: consoleCollapsed && !view }">
                            <TabsContent value="testcases" force-mount class="mt-0 data-[state=inactive]:hidden">
                                <TestcasesPanel ref="testcasesRef" :problem-slug="slug" :contest-slug="contestSlug"
                                    :sample-input="sampleInput" :sample-output="sampleOutput" />
                            </TabsContent>
                            <!-- The verdict console stays mounted on the other tabs: it holds the verdict stream. -->
                            <TabsContent value="result" force-mount class="mt-0 data-[state=inactive]:hidden">
                                <VerdictConsole :submission="latest" :expected-count="ladderHint" @judged="onJudged"
                                    @check-submissions="showTab('submissions')" />
                            </TabsContent>
                            <!-- Kept mounted for the count on its tab, its page and its live rows. -->
                            <TabsContent value="submissions" force-mount class="mt-0 data-[state=inactive]:hidden">
                                <ProblemSubmissions :problem-slug="slug" :pending-submission="unlisted"
                                    :highlight-id="latest?.id" @consumed="unlisted = null"
                                    @count="submissionCount = $event" @load="onLoad" @newest="newest = $event" />
                            </TabsContent>
                        </div>
                    </Tabs>
                </section>
            </ResizablePanel>
        </ResizablePanelGroup>

        <!-- Run sits before Submit in the page's action bar. -->
        <Teleport defer :to="actionsTarget ?? 'body'" :disabled="!actionsTarget">
            <Button v-if="authStore.isAuthenticated" variant="outline" size="sm"
                class="order-1 h-9 gap-2 bg-card px-3.5" data-test="run" :disabled="running || !!disabledReason"
                @click="run">
                <Loader2 v-if="running" class="animate-spin motion-reduce:animate-none" />
                <Play v-else class="size-3.5 fill-current" />
                {{ running ? 'Running…' : 'Run' }}
            </Button>
        </Teleport>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, inject, provide, watch, nextTick } from 'vue'
import { storeToRefs } from 'pinia'
import { useEventListener } from '@vueuse/core'
import { ChevronDown, ChevronUp, Loader2, Play } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { ResizablePanelGroup, ResizablePanel } from '@/components/ui/resizable'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import ProblemSubmit from './ProblemSubmit.vue'
import ProblemSubmissions from './ProblemSubmissions.vue'
import TestcasesPanel from './TestcasesPanel.vue'
import VerdictConsole from './VerdictConsole.vue'
import WorkspaceHandle from './WorkspaceHandle.vue'
import { useLanguageStore } from '@/stores/language'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import { SHOW_CONSOLE } from '@/lib/consoleReveal'
import { verdictMeta } from '@/lib/verdict'
import { isTerminalStatus, type Submission } from '@/types/submission'

const props = defineProps<{
    slug: string
    // The page's action bar: Run and Submit render there. Without one they stay in this pane.
    actionsTo?: string
    // A phone shows one part at a time: the editor ('code') or the console ('result'). Unset: both, split.
    view?: 'code' | 'result'
    // The problem's sample, the first case on the Testcases tab.
    sampleInput?: string | null
    sampleOutput?: string | null
    // Passed on to ProblemSubmit: the running contest submissions count for, and why submitting is off.
    contestSlug?: string
    disabledReason?: string
}>()
const emit = defineEmits<{
    (e: 'judged', submission: Submission): void
    (e: 'contest-not-running'): void
    // The reader's latest submission with its current status: this page's, else the newest in the list.
    (e: 'last', submission: Submission | null): void
    // Whether this page's own submission is being judged right now (the statement recedes meanwhile).
    (e: 'judging', busy: boolean): void
}>()

const authStore = useAuthStore()

// Editor share of the pane's height; the console takes the rest, or only its tab bar when collapsed. A submit hands
// the console the larger share, so the ladder is in view while the judge works; the handle puts it back.
const EDITOR_SPLIT = 54
const COLLAPSED_SIZE = 6
const CONSOLE_WHILE_JUDGING = 55

// --- Focus mode: the whole workspace (editor, console, Run and Submit) fills the window; Escape leaves ---
// An in-page layer, not the Fullscreen API: that one hid everything portaled to body (the language menu, the clear
// confirm, the login dialog, every toast) and the action bar's Run and Submit with them.
const FOCUS_ACTIONS_ID = 'solve-focus-actions'
const focused = ref(false)
const actionsTarget = computed(() => (focused.value ? `#${FOCUS_ACTIONS_ID}` : props.actionsTo))
useEventListener(document, 'keydown', (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !focused.value || e.defaultPrevented) return
    // Escape closes an open menu, list or dialog first; the next one leaves focus mode.
    if ((e.target as HTMLElement | null)?.closest?.('[role="dialog"], [role="listbox"], [role="menu"]')) return
    focused.value = false
})
// The page under the layer must not scroll along with the editor.
let focusConsoleSize: number | null = null
let focusConsoleWasCollapsed = false
watch(focused, async (active) => {
    document.documentElement.classList.toggle('overflow-hidden', active)
    document.documentElement.classList.toggle('solve-focus-active', active)
    const panel = consolePanel.value
    if (!panel) return
    if (active) {
        focusConsoleSize = panel.getSize?.() ?? null
        focusConsoleWasCollapsed = consoleCollapsed.value || (focusConsoleSize !== null && focusConsoleSize < 20)
        // Focus mode is for the whole workspace: don't let a previously collapsed console hide its tabs.
        if (focusConsoleWasCollapsed) {
            panel.expand()
            await nextTick()
            panel.resize?.(46)
        }
    } else if (focusConsoleSize !== null) {
        if (focusConsoleWasCollapsed) panel.collapse()
        else panel.resize?.(focusConsoleSize)
        focusConsoleSize = null
    }
}, { flush: 'post' })
onBeforeUnmount(() => {
    document.documentElement.classList.remove('overflow-hidden', 'solve-focus-active')
})

// This pane owns language loading: it fetches on mount. The store caches, so the call is idempotent.
const languageStore = useLanguageStore()
const { languages } = storeToRefs(languageStore)
onMounted(() => languageStore.fetchLanguages())

const submitRef = ref<InstanceType<typeof ProblemSubmit> | null>(null)
const testcasesRef = ref<InstanceType<typeof TestcasesPanel> | null>(null)
const onKeydown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.defaultPrevented || e.isComposing) return
    e.preventDefault()
    submitRef.value?.submit()
}

type ConsoleTab = 'testcases' | 'result' | 'submissions'
const tab = ref<ConsoleTab>('testcases')
watch(() => props.view, (view) => {
    if (view === 'result') tab.value = 'result'
})
const tabs: { value: ConsoleTab; label: string }[] = [
    { value: 'testcases', label: 'Test cases' },
    { value: 'result', label: 'Verdict' },
    { value: 'submissions', label: 'Submissions' },
]
const activeTabHint = computed(() => ({
    testcases: 'Run against the sample or add custom inputs to compare outputs.',
    result: 'Follow judging progress and inspect the result for each test.',
    submissions: 'Review previous attempts, open their details or load code into the editor.',
}[tab.value]))

const consolePanel = ref<{ collapse: () => void; expand: () => void; resize?: (size: number) => void; getSize?: () => number } | null>(null)
const consoleCollapsed = ref(false)
const toggleConsole = () => (consoleCollapsed.value ? consolePanel.value?.expand() : consolePanel.value?.collapse())

// The page can hide the console (a phone's other views). Showing a tab opens it, in view.
const showPane = inject(SHOW_CONSOLE, undefined)
const showTab = (t: ConsoleTab) => {
    tab.value = t
    if (consoleCollapsed.value) consolePanel.value?.expand()
    showPane?.()
}
provide(SHOW_CONSOLE, () => showTab('result'))

// --- Submit: the latest submission drives the Result tab and joins the Submissions list as a live row ---
const latest = ref<Submission | null>(null)
const unlisted = ref<Submission | null>(null)
const latestStatus = ref<number | null>(null)
const onSubmit = (submission: Submission) => {
    latest.value = submission
    unlisted.value = submission
    latestStatus.value = submission.status
    // A new submission brings its result forward; the code stays in the editor.
    showTab('result')
    // Split layout only (a phone shows one part at a time): the console grows, never shrinks, for the ladder.
    const panel = consolePanel.value
    if (!props.view && panel?.resize && (panel.getSize?.() ?? 0) < CONSOLE_WHILE_JUDGING) panel.resize(CONSOLE_WHILE_JUDGING)
}
const onJudged = (verdict: Submission) => {
    latestStatus.value = verdict.status
    judged.value = verdict
    emit('judged', verdict)
}
const resultMeta = computed(() => (latestStatus.value === null ? null : verdictMeta(latestStatus.value)))
const resultBusy = computed(() => latestStatus.value !== null && !isTerminalStatus(latestStatus.value))
watch(resultBusy, (busy) => emit('judging', busy))

const submissionCount = ref(0)

const newest = ref<Submission | null>(null)
const judged = ref<Submission | null>(null)
// How many tests the problem has, as far as this pane knows: the last verdict's count, for the ladder before the judge
// says. Null when nothing has been judged here yet.
const ladderHint = computed(() => judged.value?.details?.length ?? newest.value?.details?.length ?? null)
watch(
    () => {
        if (!latest.value) return newest.value
        if (judged.value?.id === latest.value.id) return judged.value
        return { ...latest.value, status: latestStatus.value ?? latest.value.status }
    },
    (s) => emit('last', s),
)

// --- Run: the code against the Testcases tab's cases ---
const running = computed(() => !!testcasesRef.value?.running)
const { triggerToast, undo } = useToast()
const run = async () => {
    const source = submitRef.value?.source()
    if (!source?.sourceCode.trim()) {
        triggerToast('Write some code before running it', 'error')
        return
    }
    showTab('testcases')
    await testcasesRef.value?.run(source)
}

// A past submission's code back in the editor. It replaces what was there, so the toast offers Undo while the
// previous code is still at hand; an empty editor had nothing to lose.
const onLoad = (submission: Submission) => {
    const previous = submitRef.value?.source()
    submitRef.value?.loadCode(submission.sourceCode, submission.language?.identifier)
    if (previous?.sourceCode.trim()) {
        undo('Code loaded into the editor', {
            description: 'Undo puts the code you had back.',
            commit: () => {},
            onUndo: () => submitRef.value?.loadCode(previous.sourceCode, previous.languageIdentifier),
        })
    } else {
        triggerToast('Code loaded into the editor', 'success')
    }
}
</script>
