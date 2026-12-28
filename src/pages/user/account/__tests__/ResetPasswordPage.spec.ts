// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, AxiosHeaders } from 'axios'
import { createMemoryHistory, createRouter } from 'vue-router'

const h = vi.hoisted(() => ({ request: vi.fn(), confirm: vi.fn() }))
vi.mock('@/services/authService', () => ({ default: { requestPasswordReset: h.request, confirmPasswordReset: h.confirm } }))

import ResetPasswordPage from '../ResetPasswordPage.vue'
import { useLoginPrompt } from '@/composables/useLoginPrompt'

const refusal = (status: number, data: unknown, headers = {}) => new AxiosError('refused', undefined, undefined, undefined, {
    status, statusText: '', data, headers, config: { headers: new AxiosHeaders() },
})

async function open(path: string) {
    setActivePinia(createPinia())
    useLoginPrompt().open.value = false
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: '/reset-password', component: ResetPasswordPage }, { path: '/problems', component: { template: '<div />' } }],
    })
    await router.push(path)
    const wrapper = mount({ template: '<RouterView />' }, { global: { plugins: [router] } })
    await flushPromises()
    return { wrapper, router }
}
async function setPassword(wrapper: Awaited<ReturnType<typeof open>>['wrapper'], password: string, confirm = password) {
    await wrapper.get('#reset-new-password').setValue(password)
    await wrapper.get('#reset-confirm-password').setValue(confirm)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
}

afterEach(() => vi.clearAllMocks())

describe('ResetPasswordPage', () => {
    it('says the same thing whether or not the address has an account', async () => {
        h.request.mockResolvedValue({})
        const { wrapper } = await open('/reset-password')
        await wrapper.get('#reset-email').setValue('a@x.io')
        await wrapper.get('form').trigger('submit')
        await flushPromises()
        expect(h.request).toHaveBeenCalledWith('a@x.io')
        expect(wrapper.get('[role=status]').text()).toContain('If an account with a password uses a@x.io')
    })

    it('says how long to wait after too many requests', async () => {
        h.request.mockRejectedValue(refusal(429, {}, { 'retry-after': '1800' }))
        const { wrapper } = await open('/reset-password')
        await wrapper.get('#reset-email').setValue('a@x.io')
        await wrapper.get('form').trigger('submit')
        await flushPromises()
        expect(wrapper.get('[role=alert]').text()).toContain('Try again in 30 minutes.')
    })

    it('takes the token out of the address, sets the password and opens the login dialog', async () => {
        h.confirm.mockResolvedValue({})
        const { wrapper, router } = await open('/reset-password#token=abc-123')
        expect(router.currentRoute.value.fullPath).toBe('/reset-password')
        await setPassword(wrapper, 'NewPass12')
        expect(h.confirm).toHaveBeenCalledWith('abc-123', 'NewPass12')
        expect(router.currentRoute.value.path).toBe('/problems')
        expect(useLoginPrompt().open.value).toBe(true)
    })

    it('checks the password before it spends the link', async () => {
        const { wrapper } = await open('/reset-password#token=abc')
        await setPassword(wrapper, 'short')
        await setPassword(wrapper, 'NewPass12', 'NewPass13')
        expect(h.confirm).not.toHaveBeenCalled()
        expect(wrapper.get('[role=alert]').text()).toContain('do not match')
    })

    it('offers a new link when this one is used up', async () => {
        h.confirm.mockRejectedValue(refusal(400, { code: 'PASSWORD_RESET_INVALID', message: 'This reset link has expired' }))
        const { wrapper } = await open('/reset-password#token=old')
        await setPassword(wrapper, 'NewPass12')
        await wrapper.get('[role=alert] button').trigger('click')
        expect(wrapper.find('#reset-email').exists()).toBe(true)
    })
})
