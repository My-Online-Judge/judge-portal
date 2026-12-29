// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const h = vi.hoisted(() => ({ startVirtual: vi.fn(), success: vi.fn(), error: vi.fn() }))
vi.mock('@/services/contestService', () => ({ default: { startVirtual: h.startVirtual } }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ success: h.success, error: h.error }) }))

import VirtualContestAction from '../VirtualContestAction.vue'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import { useAuthStore } from '@/stores/auth'

const RUN = { startedAt: '2026-10-24T10:00:00Z', endsAt: '2026-10-24T12:00:00Z' }
const contest = (over = {}) => ({
    slug: 'cup', status: 'PUBLISHED', phase: 'ENDED', frozen: false, enrollment: 'OPEN', enrolled: false, virtualRun: null,
    startsAt: '2026-10-21T10:00:00Z', endsAt: '2026-10-21T12:00:00Z', ...over,
})
let wrapper: VueWrapper | undefined
const mountAction = (over = {}, { running = false, signedIn = true } = {}) => {
    setActivePinia(createPinia())
    if (signedIn) useAuthStore().user = { id: 'me', permissions: [] } as never
    wrapper = mount(VirtualContestAction, { props: { contest: contest(over) as never, running, offsetMs: 0 }, attachTo: document.body })
    return wrapper
}

describe('VirtualContestAction', () => {
    beforeEach(() => {
        h.startVirtual.mockResolvedValue({ data: { data: RUN } })
    })
    afterEach(() => {
        wrapper?.unmount()
        vi.clearAllMocks()
    })

    it('startsOneAndSaysSo', async () => {
        const w = mountAction()
        expect(w.text()).toContain('2 h clock')
        await w.get('button').trigger('click')
        await flushPromises()
        expect(h.startVirtual).toHaveBeenCalledWith('cup')
        expect(w.emitted('started')).toHaveLength(1)
    })

    it.each([
        ['signed out', {}, false],
        ['still running', { phase: 'RUNNING' }, true],
        ['a draft', { status: 'DRAFT' }, true],
        ['frozen', { frozen: true }, true],
        ['private, not a contestant', { enrollment: 'PASSWORD' }, true],
    ])('isNotOfferedWhen: %s', (_, over, signedIn) => {
        expect(mountAction(over, { signedIn }).find('[data-test="virtual-action"]').exists()).toBe(false)
    })

    it('aContestantOfAPrivateContestMayTakeIt', () => {
        expect(mountAction({ enrollment: 'INVITE', enrolled: true }).find('button').exists()).toBe(true)
    })

    it('whileItRunsThereIsAClockAndNothingToStart', () => {
        const w = mountAction({ virtualRun: RUN }, { running: true })
        expect(w.text()).toContain('Your virtual contest ends in')
        expect(w.find('button').exists()).toBe(false)
    })

    it('startingAgainAsksFirstBecauseItReplacesTheLastOne', async () => {
        const w = mountAction({ virtualRun: RUN })
        await w.get('button').trigger('click')
        expect(h.startVirtual).not.toHaveBeenCalled()
        w.getComponent(ConfirmDialog).vm.$emit('confirm')
        await flushPromises()
        expect(h.startVirtual).toHaveBeenCalledTimes(1)
    })

    it('aRefusalIsShownAndTheButtonStays', async () => {
        h.startVirtual.mockRejectedValue(new Error('Network Error'))
        const w = mountAction()
        await w.get('button').trigger('click')
        await flushPromises()
        expect(h.error).toHaveBeenCalledWith("Couldn't start the virtual contest. Try again.")
        expect(w.emitted('started')).toBeUndefined()
        expect(w.get('button').attributes('disabled')).toBeUndefined()
    })
})
