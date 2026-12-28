// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'

const h = vi.hoisted(() => ({ messages: vi.fn(), info: vi.fn() }))
vi.mock('@/services/contestService', () => ({ default: { messages: h.messages } }))
vi.mock('@/api/refreshSession', () => ({ ensureFreshSession: async () => undefined }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ info: h.info }) }))

import { MESSAGES_POLL_MS, useContestMessages } from '../useContestMessages'

const announcement = (id: string, body = `body ${id}`) => ({ id, body, createdAt: '2026-10-21T10:00:00Z' })
const question = (id: string, over: Record<string, unknown> = {}) => ({
    id, problemLabel: 'A', body: `question ${id}`, askedAt: '2026-10-21T10:00:00Z', answer: null, answeredAt: null,
    published: false, mine: true, askedBy: null, ...over,
})
const answer = (announcements: unknown[], questions: unknown[] = []) =>
    h.messages.mockResolvedValue({ data: { data: { announcements, questions, canAsk: true } } })

const slug = ref('spring-cup')
const live = ref(true)
const canManage = ref(false)
let state: ReturnType<typeof useContestMessages>
let wrapper: VueWrapper
const start = async () => {
    wrapper = mount(defineComponent({ setup() { state = useContestMessages({ slug, live, canManage }); return () => null } }))
    await flushPromises()
}
const poll = async () => {
    await vi.advanceTimersByTimeAsync(MESSAGES_POLL_MS)
    await flushPromises()
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    slug.value = 'spring-cup'
    live.value = true
    canManage.value = false
    answer([announcement('1')])
})
afterEach(() => {
    wrapper.unmount()
    vi.useRealTimers()
    vi.clearAllMocks()
})

describe('useContestMessages', () => {
    it('tellsOnlyWhatArrivesAfterTheFirstRead', async () => {
        await start()
        expect(h.info).not.toHaveBeenCalled()
        await poll()
        expect(h.info).not.toHaveBeenCalled()
        answer([announcement('2'), announcement('1')])
        await poll()
        expect(h.info).toHaveBeenCalledExactlyOnceWith('New announcement', { description: 'body 2' })
        await poll()
        expect(h.info).toHaveBeenCalledTimes(1)
    })

    it('tellsAContestantAboutAnAnswerAndAboutAChangedOne', async () => {
        answer([], [question('q')])
        await start()
        answer([], [question('q', { answer: 'Yes', answeredAt: 't1' })])
        await poll()
        expect(h.info).toHaveBeenLastCalledWith('Your question was answered', { description: 'Yes' })
        answer([], [question('q', { answer: 'No', answeredAt: 't2' })])
        await poll()
        expect(h.info).toHaveBeenLastCalledWith('Your question was answered', { description: 'No' })
    })

    it('tellsAManagerAboutQuestionsButNotAboutTheirOwnWrites', async () => {
        canManage.value = true
        await start()
        answer([announcement('mine'), announcement('1')])
        await state.refresh()
        expect(h.info).not.toHaveBeenCalled()
        answer([announcement('mine'), announcement('1')], [question('q', { mine: false })])
        await poll()
        expect(h.info).toHaveBeenCalledExactlyOnceWith('New question', { description: 'question q' })
    })

    it('aFailedReadKeepsWhatIsShownAndTriesAgain', async () => {
        await start()
        h.messages.mockRejectedValueOnce(new Error('Network Error'))
        await poll()
        expect(state.error.value).toBe(true)
        expect(state.messages.value!.announcements).toHaveLength(1)
        await poll()
        expect(state.error.value).toBe(false)
    })

    it('someoneRemovedFromThePrivateContestStopsSeeingIt', async () => {
        await start()
        h.messages.mockRejectedValue({ isAxiosError: true, response: { status: 403 } })
        await poll()
        expect(state.messages.value).toBeNull()
    })

    it('readsNothingWithoutASlugAndStopsOnceOver', async () => {
        slug.value = ''
        await start()
        await poll()
        expect(h.messages).not.toHaveBeenCalled()
        slug.value = 'spring-cup'
        await flushPromises()
        expect(h.messages).toHaveBeenCalledTimes(1)
        live.value = false
        await flushPromises()
        expect(h.messages).toHaveBeenCalledTimes(2)
        await poll()
        expect(h.messages).toHaveBeenCalledTimes(2)
    })
})
