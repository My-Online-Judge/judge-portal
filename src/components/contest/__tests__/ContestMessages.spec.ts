// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'

const h = vi.hoisted(() => ({ ask: vi.fn(), announce: vi.fn(), answer: vi.fn(), removeAnnouncement: vi.fn(), success: vi.fn(), error: vi.fn() }))
vi.mock('@/services/contestService', () => ({ default: { ask: h.ask, announce: h.announce, answer: h.answer, removeAnnouncement: h.removeAnnouncement } }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ success: h.success, error: h.error }) }))

import ContestMessages from '../ContestMessages.vue'

const at = '2026-10-21T10:00:00Z'
const question = (over: Record<string, unknown> = {}) => ({
    id: 'q1', problemLabel: 'A', body: 'Is n positive?', askedAt: at, answer: null, answeredAt: null, published: false,
    mine: true, askedBy: null, ...over,
})
let wrapper: VueWrapper
const show = (messages: Record<string, unknown> | null, more: Record<string, unknown> = {}) => {
    wrapper = mount(ContestMessages, {
        attachTo: document.body,
        props: {
            slug: 'spring-cup', error: false, canManage: false, problems: [{ label: 'A', problemSlug: 'sum', title: 'Sum' }],
            messages: messages && ({ announcements: [], questions: [], canAsk: true, ...messages } as never), ...more,
        },
    })
    return wrapper
}
const submit = (label: string) => wrapper.findAll('button').find((b) => b.text() === label)!.element.closest('form')!
const send = async (label: string) => {
    submit(label).dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
}

beforeEach(() => {
    for (const fn of [h.ask, h.announce, h.answer, h.removeAnnouncement]) fn.mockResolvedValue({})
})
afterEach(() => {
    wrapper.unmount()
    document.body.innerHTML = ''
    vi.clearAllMocks()
})

describe('ContestMessages', () => {
    it('showsMarkupAsText', () => {
        const w = show({ announcements: [{ id: 'a', body: '<img src=x onerror=alert(1)>', createdAt: at }] })
        expect(w.text()).toContain('<img src=x onerror=alert(1)>')
        expect(w.find('img').exists()).toBe(false)
    })

    it('aDoubleClickSendsAQuestionOnceAndClearsIt', async () => {
        const w = show({})
        await w.get('#question-body').setValue('Is n positive?')
        const form = submit('Ask')
        form.dispatchEvent(new Event('submit', { cancelable: true }))
        form.dispatchEvent(new Event('submit', { cancelable: true }))
        await flushPromises()
        expect(h.ask).toHaveBeenCalledExactlyOnceWith('spring-cup', 'Is n positive?', null)
        expect((w.get('#question-body').element as HTMLTextAreaElement).value).toBe('')
        expect(w.emitted('changed')).toHaveLength(1)
    })

    it('aRefusedQuestionStaysInTheBox', async () => {
        h.ask.mockRejectedValue({ isAxiosError: true, response: { status: 409, data: { message: 'Five questions are waiting' } } })
        const w = show({})
        await w.get('#question-body').setValue('Again?')
        await send('Ask')
        expect(h.error).toHaveBeenCalledWith('Five questions are waiting')
        expect((w.get('#question-body').element as HTMLTextAreaElement).value).toBe('Again?')
        expect(w.emitted('changed')).toBeUndefined()
    })

    it('onlyThoseWhoMayAskSeeTheForm', () => {
        expect(show({ canAsk: false }).find('#question-body').exists()).toBe(false)
    })

    it('aManagerAnswersPrivatelyUnlessToldOtherwise', async () => {
        const w = show({ questions: [question({ mine: false, askedBy: { id: 'u', username: 'alice', name: null } })] }, { canManage: true })
        expect(w.text()).toContain('by alice')
        await w.findAll('button').find((b) => b.text() === 'Answer')!.trigger('click')
        await w.get('#answer-q1').setValue('Yes')
        await send('Send answer')
        expect(h.answer).toHaveBeenCalledWith('spring-cup', 'q1', 'Yes', false)
        expect(w.find('#answer-q1').exists()).toBe(false)
    })

    it('aFailedReadOffersARetry', async () => {
        const w = show(null, { error: true })
        await w.get('button').trigger('click')
        expect(w.emitted('changed')).toHaveLength(1)
    })
})
