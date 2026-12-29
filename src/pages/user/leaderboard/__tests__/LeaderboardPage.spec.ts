// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const h = vi.hoisted(() => ({ list: vi.fn() }))
vi.mock('@/services/leaderboardService', () => ({ default: { list: h.list } }))
vi.mock('vue-router', async () => {
    const { defineComponent, h: r } = await import('vue')
    return { RouterLink: defineComponent({ props: ['to'], setup: (p, { slots }) => () => r('a', { href: p.to }, slots.default?.()) }) }
})

import LeaderboardPage from '../LeaderboardPage.vue'
import PaginationFooter from '@/components/common/PaginationFooter.vue'
import { useAuthStore } from '@/stores/auth'

const answer = (data: unknown[]) => ({
    data: { data, pagination: { page: 0, size: 20, totalElements: data.length, totalPages: 1, hasPrev: false, hasNext: false } },
})
const rows = [
    { rank: 1, user: { id: 'u1', username: 'alice', name: 'Alice' }, solved: 7 },
    { rank: 2, user: { id: 'deadbeef-1', username: null, name: null }, solved: 3 },
]

describe('LeaderboardPage', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        setActivePinia(createPinia())
    })

    it('ranksUsersAndMarksTheViewersRow', async () => {
        h.list.mockResolvedValue(answer(rows))
        useAuthStore().user = { id: 'u1', permissions: [] } as never
        const w = mount(LeaderboardPage)
        await flushPromises()
        expect(h.list).toHaveBeenCalledWith(expect.any(AbortSignal), { page: 0, size: 20 })
        const trs = w.findAll('tbody tr')
        expect(trs.map((r) => r.findAll('td').map((c) => c.text()))).toEqual([['1', 'aliceAlice', '7'], ['2', 'Contestant deadbeef', '3']])
        expect(trs.map((r) => r.attributes('aria-current'))).toEqual(['true', undefined])
    })

    it('turnsPagesAndAnotherSizeStartsOver', async () => {
        h.list.mockResolvedValue(answer(rows))
        const w = mount(LeaderboardPage)
        await flushPromises()
        w.getComponent(PaginationFooter).vm.$emit('change-page', 2)
        expect(h.list).toHaveBeenLastCalledWith(expect.any(AbortSignal), { page: 2, size: 20 })
        w.getComponent(PaginationFooter).vm.$emit('update:size', 50)
        expect(h.list).toHaveBeenLastCalledWith(expect.any(AbortSignal), { page: 0, size: 50 })
    })

    it('anEmptyBoardAndAFailedReadSaySo', async () => {
        h.list.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValue(answer([]))
        const w = mount(LeaderboardPage)
        await flushPromises()
        expect(w.text()).toContain('Check your connection')
        await w.findAll('button').find((b) => b.text() === 'Retry')!.trigger('click')
        await flushPromises()
        expect(w.text()).toContain('No one is ranked yet')
    })
})
