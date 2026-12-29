// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h as render, onMounted, type Ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'

const h = vi.hoisted(() => ({
    isDesktop: null as unknown as Ref<boolean>,
    getProblemBySlug: vi.fn(),
    getContest: vi.fn(),
    getContestProblem: vi.fn(),
    solveMounts: 0,
    route: null as unknown as { params: Record<string, string> },
    getMe: vi.fn(),
    ensureFreshSession: vi.fn(),
    calls: [] as string[],
}))

vi.mock('@vueuse/core', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@vueuse/core')>()
    const { ref } = await import('vue')
    h.isDesktop = ref(true)
    return { ...actual, useMediaQuery: () => h.isDesktop }
})
vi.mock('vue-router', async (importOriginal) => {
    const { reactive: r } = await import('vue')
    h.route = r({ params: { slug: 'tong-tu-1-den-n' } as Record<string, string> })
    return { ...(await importOriginal<typeof import('vue-router')>()), useRoute: () => h.route }
})
vi.mock('@/services/problemService', () => ({ default: { getProblemBySlug: h.getProblemBySlug } }))
vi.mock('@/services/contestService', () => ({ default: { get: h.getContest, getProblem: h.getContestProblem } }))
vi.mock('@/composables/useContestMessages', () => ({ useContestMessages: vi.fn() })) // has its own tests
vi.mock('@/services/authService', () => ({ default: { getMe: h.getMe, logout: vi.fn() } }))
vi.mock('@/api/refreshSession', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/api/refreshSession')>()),
    ensureFreshSession: h.ensureFreshSession,
}))
// The real SolvePane is stubbed below, but its import chain still reaches Monaco, which needs a real browser.
vi.mock('@/lib/monaco', () => ({}))

import ProblemDetailPage from '../ProblemDetailPage.vue'
import { useAuthStore } from '@/stores/auth'
import { useLoginPrompt } from '@/composables/useLoginPrompt'

// Stands in for the editor pane: it counts its mounts and holds typed text like Monaco does.
const SolvePane = defineComponent({
    name: 'SolvePane',
    props: {
        slug: String,
        actionsTo: String,
        view: String,
        sampleInput: String,
        sampleOutput: String,
        contestSlug: String,
        disabledReason: String,
    },
    emits: ['judged', 'contest-not-running', 'last', 'judging'],
    setup() {
        onMounted(() => h.solveMounts++)
        return () => render('textarea', { 'data-testid': 'editor' })
    },
})
const Slot = defineComponent({ setup: (_, { slots }) => () => render('div', slots.default?.()) })

let wrapper: VueWrapper | null = null

beforeEach(() => {
    setActivePinia(createPinia())
    h.route.params = { slug: 'tong-tu-1-den-n' }
    h.calls.length = 0
    // Nobody signed in unless a test says so.
    h.getMe.mockResolvedValue({ data: { data: null } })
    h.ensureFreshSession.mockImplementation(async () => void h.calls.push('fresh'))
})
afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    vi.clearAllMocks()
    vi.restoreAllMocks()
})

const stubs = {
    SolvePane,
    StatementPane: true,
    ProblemHeader: true,
    RouterLink: true,
    ResizablePanelGroup: Slot,
    ResizablePanel: Slot,
    ResizableHandle: true,
    WorkspaceHandle: true,
    ProblemStatsDialog: Slot,
}

describe('ProblemDetailPage', () => {
    it('keeps the workspace mounted while navigating and swaps to the new problem on success', async () => {
        h.isDesktop.value = true
        h.solveMounts = 0
        let finishNext!: (response: unknown) => void
        const nextProblem = new Promise((resolve) => { finishNext = resolve })
        h.getProblemBySlug
            .mockResolvedValueOnce({ data: { data: { title: 'Sum' } } })
            .mockReturnValueOnce(nextProblem)
        wrapper = mount(ProblemDetailPage, { attachTo: document.body, global: { stubs } })
        await flushPromises()

        const pane = wrapper.get('#problem-pane-code').element
        const editor = wrapper.get('[data-testid="editor"]').element as HTMLTextAreaElement
        editor.value = 'previous draft'
        h.route.params.slug = 'binary-search'
        await flushPromises()

        expect(wrapper.get('[aria-current="page"]').text()).toBe('Sum')
        expect(wrapper.get('[aria-busy="true"]').element.contains(editor)).toBe(true)
        expect(wrapper.findComponent(SolvePane).props('slug')).toBe('tong-tu-1-den-n')
        expect(h.solveMounts).toBe(1)

        finishNext({ data: { data: { title: 'Binary search' } } })
        await flushPromises()

        expect(wrapper.get('[aria-current="page"]').text()).toBe('Binary search')
        expect(wrapper.get('#problem-pane-code').element).toBe(pane)
        expect(wrapper.find('[aria-busy]').exists()).toBe(false)
        expect(wrapper.findComponent(SolvePane).props('slug')).toBe('binary-search')
        expect(wrapper.get('[data-testid="editor"]').element).not.toBe(editor)
        expect(h.solveMounts).toBe(2)
    })

    it('editorSurvivesTheBreakpoint', async () => {
        h.isDesktop.value = true
        h.solveMounts = 0
        h.getProblemBySlug.mockResolvedValue({ data: { data: { slug: 'tong-tu-1-den-n', title: 'TỔNG TỪ 1 ĐẾN N' } } })
        wrapper = mount(ProblemDetailPage, {
            attachTo: document.body,
            global: {
                stubs: {
                    SolvePane,
                    StatementPane: true,
                    ProblemHeader: true,
                    RouterLink: true,
                    ResizablePanelGroup: Slot,
                    ResizablePanel: Slot,
                    ResizableHandle: true,
                    WorkspaceHandle: true,
                    ProblemStatsDialog: Slot,
                },
            },
        })
        await flushPromises()

        const editor = document.querySelector<HTMLTextAreaElement>('[data-testid="editor"]')!
        expect(editor).not.toBeNull()
        editor.value = 'int main() {}'
        expect(wrapper.findComponent(SolvePane).props('actionsTo')).toBe('#problem-actions')
        expect(wrapper.findComponent(SolvePane).props('view')).toBeUndefined()

        // Below 900 px: the same pane moves into the Code view and renders Run and Submit in the pinned bar.
        h.isDesktop.value = false
        await flushPromises()
        expect(h.solveMounts).toBe(1)
        expect(document.querySelectorAll('[data-testid="editor"]')).toHaveLength(1)
        expect(document.getElementById('problem-view-code')?.contains(editor)).toBe(true)
        expect(editor.value).toBe('int main() {}')
        expect(wrapper.findComponent(SolvePane).props('actionsTo')).toBe('#problem-actions-mobile')
        expect(wrapper.findComponent(SolvePane).props('view')).toBe('code')

        // And back.
        h.isDesktop.value = true
        await flushPromises()
        expect(h.solveMounts).toBe(1)
        expect(document.getElementById('problem-view-code')).toBeNull()
        expect(document.querySelector('[data-testid="editor"]')).toBe(editor)
        expect(editor.value).toBe('int main() {}')
    })

    describe('the session before the read', () => {
        // A lapsed access cookie makes the public problem read anonymous, and a draft (INACTIVE) problem is a 404 then.
        const draft = { problemSlug: 'tong-tu-1-den-n', title: 'TỔNG TỪ 1 ĐẾN N', status: 0 }
        const mountProblemPage = async () => {
            h.isDesktop.value = true
            wrapper = mount(ProblemDetailPage, { attachTo: document.body, global: { stubs } })
            await flushPromises()
            return wrapper
        }
        beforeEach(() => {
            h.getProblemBySlug.mockImplementation(async () => {
                h.calls.push('problem')
                return { data: { data: draft } }
            })
        })

        it('aHardLoadAfterALapsedCookieWaitsForTheSessionAndFreshensItBeforeReadingTheProblem', async () => {
            // The header's /auth/me is on its way (its 401 is being refreshed by the interceptor).
            let signIn!: (v: unknown) => void
            h.getMe.mockReturnValue(new Promise((r) => (signIn = r)))
            const w = await mountProblemPage()
            expect(h.getProblemBySlug).not.toHaveBeenCalled()

            signIn({ data: { data: { id: 'admin', permissions: ['problem:update'] } } })
            await flushPromises()
            expect(h.calls).toEqual(['fresh', 'problem'])
            expect(w.findComponent(SolvePane).exists()).toBe(true)
        })

        it('anAnonymousVisitorReadsWithoutARefresh', async () => {
            await mountProblemPage()
            expect(h.ensureFreshSession).not.toHaveBeenCalled()
            expect(h.calls).toEqual(['problem'])
        })
    })

    describe('in a contest', () => {
        const problem = { problemSlug: 'tong-hai-so', title: 'Tổng hai số', status: 1 }
        const contest = (phase: string, status = 'PUBLISHED') => ({
            slug: 'spring-cup', title: 'Spring cup', phase, status, problems: [], myProgress: {},
            startsAt: '2026-10-21T09:00:00Z', endsAt: '2026-10-21T11:00:00Z', serverTime: '2026-10-21T10:00:00Z',
        })
        const mountContestPage = async ({ signedIn = true } = {}) => {
            h.isDesktop.value = true
            h.route.params = { contestSlug: 'spring-cup', label: 'A' }
            if (signedIn) useAuthStore().user = { id: 'me', permissions: [] } as never
            wrapper = mount(ProblemDetailPage, { attachTo: document.body, global: { stubs } })
            await flushPromises()
            return wrapper
        }
        const PRACTICE = 'Practice: this contest has ended, so submissions do not count.'

        afterEach(() => {
            h.route.params = { slug: 'tong-tu-1-den-n' }
            useLoginPrompt().open.value = false
        })

        it('aSignedOutVisitorGetsTheLoginDialogAndThenTheProblem', async () => {
            h.getMe.mockRejectedValue({ response: { status: 401 } })
            vi.spyOn(console, 'error').mockImplementation(() => {})
            h.getContest.mockResolvedValue({ data: { data: contest('RUNNING') } })
            h.getContestProblem.mockResolvedValue({ data: { data: problem } })
            const w = await mountContestPage({ signedIn: false })
            // The header's login dialog, not the admin console's sign-in page; the problem is not asked for (a 401).
            expect(useLoginPrompt().open.value).toBe(true)
            expect(h.getContestProblem).not.toHaveBeenCalled()
            expect(w.text()).toContain('Log in to open this problem')
            expect(w.findComponent(SolvePane).exists()).toBe(false)

            useAuthStore().user = { id: 'me', permissions: [] } as never
            await flushPromises()
            expect(h.getContestProblem).toHaveBeenCalledWith(expect.any(AbortSignal), 'spring-cup', 'A')
            expect(w.findComponent(SolvePane).props('contestSlug')).toBe('spring-cup')
        })

        it('aRunningContestSubmitsWithItsSlug', async () => {
            h.getContest.mockResolvedValue({ data: { data: contest('RUNNING') } })
            h.getContestProblem.mockResolvedValue({ data: { data: problem } })
            const w = await mountContestPage()
            expect(h.getContest).toHaveBeenCalledWith(expect.any(AbortSignal), 'spring-cup')
            expect(h.getContestProblem).toHaveBeenCalledWith(expect.any(AbortSignal), 'spring-cup', 'A')
            expect(h.getProblemBySlug).not.toHaveBeenCalled()
            const pane = w.findComponent(SolvePane)
            expect(pane.props('contestSlug')).toBe('spring-cup')
            // The editor and the submissions list work on the problem's own slug.
            expect(pane.props('slug')).toBe('tong-hai-so')
            expect(pane.props('disabledReason')).toBeUndefined()
            expect(w.text()).not.toContain(PRACTICE)
        })

        it('aDraftInItsWindowIsAPreviewThatSubmitsWithoutTheContest', async () => {
            // Only an editor sees a draft; the judge takes contest submissions for a published contest only.
            h.getContest.mockResolvedValue({ data: { data: contest('RUNNING', 'DRAFT') } })
            h.getContestProblem.mockResolvedValue({ data: { data: problem } })
            const w = await mountContestPage()
            expect(w.findComponent(SolvePane).props('contestSlug')).toBeUndefined()
            expect(w.text()).toContain('Preview: this contest is a draft, so submissions do not count.')
        })

        it('aProblemTheContestDoesNotShowIsNotAvailable', async () => {
            h.getContest.mockResolvedValue({ data: { data: contest('UPCOMING') } })
            h.getContestProblem.mockRejectedValue({ isAxiosError: true, response: { status: 404 } })
            const w = await mountContestPage()
            expect(w.text()).toContain('This problem is not available')
            expect(w.text()).not.toContain("Couldn't load this problem")
            expect(w.find('[data-test="retry"]').exists()).toBe(false)
        })

        it('aContestThatIsNotThereIsNotAvailableEither', async () => {
            h.getContest.mockRejectedValue({ isAxiosError: true, response: { status: 404 } })
            h.getContestProblem.mockRejectedValue({ isAxiosError: true, response: { status: 404 } })
            const w = await mountContestPage()
            expect(w.text()).toContain('This problem is not available')
        })

        it('aNetworkFailureOffersTryAgainWhichReadsTheProblemAgain', async () => {
            h.getContest.mockResolvedValue({ data: { data: contest('RUNNING') } })
            h.getContestProblem.mockRejectedValueOnce(new Error('Network Error'))
            const w = await mountContestPage()
            expect(w.text()).toContain("Couldn't load this problem")
            expect(w.text()).not.toContain('This problem is not available')
            expect(h.getContestProblem).toHaveBeenCalledTimes(1)

            h.getContestProblem.mockResolvedValue({ data: { data: problem } })
            await w.get('[data-test="retry"]').trigger('click')
            await flushPromises()
            expect(h.getContestProblem).toHaveBeenCalledTimes(2)
            expect(h.getContest).toHaveBeenCalledTimes(1) // the contest read had landed: not read again
            expect(w.findComponent(SolvePane).exists()).toBe(true)
        })

        it('aContestReadThatFailedIsReadAgainByTryAgain', async () => {
            h.getContest.mockRejectedValueOnce(new Error('Network Error'))
            h.getContestProblem.mockResolvedValue({ data: { data: problem } })
            const w = await mountContestPage()
            expect(w.text()).toContain("Couldn't load this problem")

            h.getContest.mockResolvedValue({ data: { data: contest('RUNNING') } })
            await w.get('[data-test="retry"]').trigger('click')
            await flushPromises()
            expect(h.getContest).toHaveBeenCalledTimes(2)
            expect(w.findComponent(SolvePane).exists()).toBe(true)
        })

        it('leavingAbortsTheContestRead', async () => {
            let signal: AbortSignal | undefined
            h.getContest.mockImplementation((s: AbortSignal) => {
                signal = s
                return new Promise(() => {})
            })
            h.getContestProblem.mockResolvedValue({ data: { data: problem } })
            await mountContestPage()
            wrapper!.unmount()
            wrapper = null
            expect(signal!.aborted).toBe(true)
        })

        it('anEndedContestIsPracticeWithABanner', async () => {
            h.getContest.mockResolvedValue({ data: { data: contest('ENDED') } })
            h.getContestProblem.mockResolvedValue({ data: { data: problem } })
            const w = await mountContestPage()
            expect(w.text()).toContain(PRACTICE)
            expect(w.findComponent(SolvePane).props('contestSlug')).toBeUndefined()
            expect(w.findComponent(SolvePane).props('disabledReason')).toBeUndefined()
        })

        it('aVirtualContestSubmitsWithTheSlugUntilItEndsThenItIsPractice', async () => {
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], now: Date.parse('2026-10-24T10:00:00Z') })
            try {
                h.getContest.mockResolvedValue({ data: { data: {
                    ...contest('ENDED'), serverTime: '2026-10-24T10:00:00Z',
                    virtualRun: { startedAt: '2026-10-24T09:00:00Z', endsAt: '2026-10-24T11:00:00Z' },
                } } })
                h.getContestProblem.mockResolvedValue({ data: { data: { ...problem, status: 0 } } })
                const w = await mountContestPage()
                const pane = w.findComponent(SolvePane)
                expect(pane.props('contestSlug')).toBe('spring-cup')
                expect(pane.props('disabledReason')).toBeUndefined()
                expect(w.text()).toContain('submissions score in your own standings')

                await vi.advanceTimersByTimeAsync(3_600_000)
                expect(pane.props('contestSlug')).toBeUndefined()
                expect(pane.props('disabledReason')).toBeDefined()
                expect(w.text()).toContain(PRACTICE)
            } finally {
                vi.useRealTimers()
            }
        })

        it('anInactiveProblemCannotBePractisedAfterTheEnd', async () => {
            h.getContest.mockResolvedValue({ data: { data: contest('ENDED') } })
            h.getContestProblem.mockResolvedValue({ data: { data: { ...problem, status: 0 } } })
            const w = await mountContestPage()
            expect(w.findComponent(SolvePane).props('disabledReason')).toBe(
                'This problem opens for practice when an admin makes it public.',
            )
        })

        it('aContestThatEndsWhileOpenSwitchesToPractice', async () => {
            h.getContest.mockResolvedValueOnce({ data: { data: contest('RUNNING') } })
            h.getContestProblem.mockResolvedValue({ data: { data: problem } })
            const w = await mountContestPage()
            const editor = document.querySelector<HTMLTextAreaElement>('[data-testid="editor"]')!
            editor.value = 'int main() {}'

            h.getContest.mockResolvedValueOnce({ data: { data: contest('ENDED') } })
            w.findComponent(SolvePane).vm.$emit('contest-not-running')
            await flushPromises()

            expect(h.getContest).toHaveBeenCalledTimes(2)
            expect(w.text()).toContain(PRACTICE)
            expect(w.findComponent(SolvePane).props('contestSlug')).toBeUndefined()
            // Same editor, same code: only the submit mode changed.
            expect(document.querySelector('[data-testid="editor"]')).toBe(editor)
            expect(editor.value).toBe('int main() {}')
        })

        const STOPPED = 'Practice: this contest is no longer running, so submissions do not count.'

        it('aContestUnpublishedWhileRunningFallsBackToPractice', async () => {
            h.getContest.mockResolvedValueOnce({ data: { data: contest('RUNNING') } })
            h.getContestProblem.mockResolvedValue({ data: { data: problem } })
            const w = await mountContestPage()
            const editor = document.querySelector<HTMLTextAreaElement>('[data-testid="editor"]')!
            editor.value = 'int main() {}'

            // Now a draft: a reader who is not an editor gets a 404 for it.
            h.getContest.mockRejectedValueOnce({ isAxiosError: true, response: { status: 404 } })
            w.findComponent(SolvePane).vm.$emit('contest-not-running')
            await flushPromises()

            expect(h.getContest).toHaveBeenCalledTimes(2)
            expect(w.findComponent(SolvePane).props('contestSlug')).toBeUndefined()
            expect(w.findComponent(SolvePane).props('disabledReason')).toBeUndefined()
            expect(w.text()).toContain(STOPPED)
            expect(w.text()).not.toContain('This problem is not available')
            expect(document.querySelector('[data-testid="editor"]')).toBe(editor)
            expect(editor.value).toBe('int main() {}')
        })

        it('aReReadThatFailsAfterTheRefusalStillPractises', async () => {
            h.getContest.mockResolvedValueOnce({ data: { data: contest('RUNNING') } })
            h.getContestProblem.mockResolvedValue({ data: { data: problem } })
            const w = await mountContestPage()
            h.getContest.mockRejectedValueOnce(new Error('Network Error'))
            w.findComponent(SolvePane).vm.$emit('contest-not-running')
            await flushPromises()
            expect(w.findComponent(SolvePane).props('contestSlug')).toBeUndefined()
            expect(w.text()).toContain(STOPPED)
        })

        it('aContestThatRunsAgainOnTheReReadTakesSubmissionsAgain', async () => {
            // Unpublished and published again in between: the fresh read is what counts.
            h.getContest.mockResolvedValue({ data: { data: contest('RUNNING') } })
            h.getContestProblem.mockResolvedValue({ data: { data: problem } })
            const w = await mountContestPage()
            w.findComponent(SolvePane).vm.$emit('contest-not-running')
            await flushPromises()
            expect(w.findComponent(SolvePane).props('contestSlug')).toBe('spring-cup')
            expect(w.text()).not.toContain(STOPPED)
        })

        it('anInactiveProblemOfAContestThatStoppedCannotBePractised', async () => {
            h.getContest.mockResolvedValueOnce({ data: { data: contest('RUNNING') } })
            h.getContestProblem.mockResolvedValue({ data: { data: { ...problem, status: 0 } } })
            const w = await mountContestPage()
            h.getContest.mockRejectedValueOnce({ isAxiosError: true, response: { status: 404 } })
            w.findComponent(SolvePane).vm.$emit('contest-not-running')
            await flushPromises()
            expect(w.findComponent(SolvePane).props('disabledReason')).toBe(
                'This problem opens for practice when an admin makes it public.',
            )
        })
    })

    it('showsTheNewTotalOnceASubmissionIsJudged', async () => {
        h.isDesktop.value = true
        // Reads the total off its prop the way ProblemMetaBar does, so it only changes if the page hands it a change Vue can see.
        const Statement = defineComponent({
            props: { problem: { type: Object, required: true }, compact: Boolean },
            setup: (props) => () => render('span', { 'data-testid': 'total' }, String(props.problem.totalSubmission)),
        })
        const base = { slug: 'tong-tu-1-den-n', title: 'T', acceptedSubmission: 1, statisticInfo: {} }
        h.getProblemBySlug
            .mockResolvedValueOnce({ data: { data: { ...base, totalSubmission: 4 } } })
            .mockResolvedValue({ data: { data: { ...base, totalSubmission: 5 } } })
        wrapper = mount(ProblemDetailPage, { attachTo: document.body, global: { stubs: { ...stubs, StatementPane: Statement } } })
        await flushPromises()
        expect(document.querySelector('[data-testid="total"]')?.textContent).toBe('4')

        wrapper.findComponent(SolvePane).vm.$emit('judged', { id: 's1', status: 0 })
        await flushPromises()
        expect(document.querySelector('[data-testid="total"]')?.textContent).toBe('5')
    })
})
