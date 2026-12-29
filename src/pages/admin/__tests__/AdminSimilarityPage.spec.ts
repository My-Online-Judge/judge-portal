// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'

const h = vi.hoisted(() => ({ get: vi.fn(), similarity: vi.fn(), byId: vi.fn(), ensureFreshSession: vi.fn() }))
vi.mock('@/services/contestService', () => ({ default: { get: h.get } }))
vi.mock('@/services/submissionService', () => ({ default: { similarity: h.similarity, getSubmissionById: h.byId } }))
vi.mock('@/api/refreshSession', () => ({ ensureFreshSession: h.ensureFreshSession }))
vi.mock('vue-router', async () => {
    const { defineComponent, h: r } = await import('vue')
    return {
        useRoute: () => ({ params: { slug: 'cup' } }),
        RouterLink: defineComponent({ props: ['to'], setup: (p, { slots }) => () => r('a', { href: p.to }, slots.default?.()) }),
    }
})

import AdminSimilarityPage from '../AdminSimilarityPage.vue'
import { Select } from '@/components/ui/select'

const side = (id: string, username: string | null) => ({ submissionId: id, userId: `user-${id}`, username, language: 'C++' })
const REPORT = {
    compared: 12, tooShort: 2, truncated: false,
    pairs: [
        { percent: 98, left: side('s1', 'alice'), right: side('s2', 'bob') },
        { percent: 61, left: side('s1', 'alice'), right: side('s3', null) },
    ],
}
const contest = (problems: unknown[]) => ({ data: { data: { id: 'c-1', slug: 'cup', problems } } })
const PROBLEMS = [{ label: 'A', problemSlug: 'sum', title: 'Sum' }, { label: 'B', problemSlug: 'max', title: 'Max' }]

let w: VueWrapper
const mountPage = async () => {
    w = mount(AdminSimilarityPage, { attachTo: document.body })
    await flushPromises()
}
const button = (text: string) => w.findAll('button').find((b) => b.text() === text)!
const press = async (text: string) => {
    await button(text).trigger('click')
    await flushPromises()
}

describe('AdminSimilarityPage', () => {
    beforeEach(() => {
        Element.prototype.scrollIntoView = vi.fn()
        h.get.mockResolvedValue(contest(PROBLEMS))
        h.similarity.mockResolvedValue({ data: { data: REPORT } })
        h.byId.mockImplementation(async (id: string) => ({ data: { data: { id, sourceCode: `<b>code of ${id}</b>` } } }))
    })
    afterEach(() => {
        w.unmount()
        vi.clearAllMocks()
    })

    it('comparesTheChosenProblemByTheContestsId', async () => {
        await mountPage()
        expect(h.similarity).not.toHaveBeenCalled()
        w.getComponent(Select).vm.$emit('update:modelValue', 'max')
        await press('Compare')
        expect(h.similarity).toHaveBeenCalledWith(expect.any(AbortSignal), 'c-1', 'max')
        expect(w.get('[data-test="report"]').text()).toContain('Compared 12 accepted solutions')
        expect(w.text()).toContain('2 too short')
        expect(w.findAll('tbody tr')).toHaveLength(2)
        expect(w.text()).toContain('Contestant user-s3')
    })

    it('readsBothSourcesAsPlainTextAndEachFailsOnItsOwn', async () => {
        await mountPage()
        await press('Compare')
        h.byId.mockImplementation(async (id: string) => {
            if (id === 's2') throw new Error('Network Error')
            return { data: { data: { id, sourceCode: '<b>x</b>' } } }
        })
        await press('Read')
        expect(w.get('pre').text()).toBe('<b>x</b>')
        expect(w.findAll('pre')).toHaveLength(1)
        expect(w.text()).toContain("Couldn't load this solution.")
        h.byId.mockResolvedValue({ data: { data: { sourceCode: 'back' } } })
        await press('Retry')
        expect(w.findAll('pre').map((p) => p.text())).toEqual(['<b>x</b>', 'back'])
    })

    it('anotherProblemDropsTheReportOfTheLast', async () => {
        await mountPage()
        await press('Compare')
        w.getComponent(Select).vm.$emit('update:modelValue', 'max')
        await flushPromises()
        expect(w.find('[data-test="report"]').exists()).toBe(false)
    })

    it('saysWhenNothingIsAlikeOrTheCheckFails', async () => {
        h.similarity.mockResolvedValueOnce({ data: { data: { compared: 1, tooShort: 0, truncated: true, pairs: [] } } })
        await mountPage()
        await press('Compare')
        expect(w.text()).toContain('Compared 1 accepted solution,')
        expect(w.text()).toContain('only the newest were compared')
        expect(w.text()).toContain('No two are alike enough')
        h.similarity.mockRejectedValueOnce(new Error('timeout'))
        await press('Compare')
        expect(w.get('[role="alert"]').text()).toContain("Couldn't compare the solutions")
        expect(w.find('[data-test="report"]').exists()).toBe(false)
    })

    it('aContestWithoutProblemsForThisAccountSaysSo', async () => {
        h.get.mockResolvedValue(contest([]))
        await mountPage()
        expect(w.text()).toContain('No problems to compare')
    })
})
