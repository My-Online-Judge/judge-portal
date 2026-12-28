// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, AxiosHeaders } from 'axios'

const h = vi.hoisted(() => ({ login: vi.fn() }))
vi.mock('@/services/authService', () => ({ default: { login: h.login } }))
vi.mock('vue-router', async (original) => ({
    ...(await original<typeof import('vue-router')>()),
    useRouter: () => ({ replace: vi.fn(), resolve: vi.fn() }),
    useRoute: () => ({ query: {} }),
}))

import AdminLoginPage from '../AdminLoginPage.vue'

async function alertAfter(status: number, headers: Record<string, string> = {}) {
    setActivePinia(createPinia())
    h.login.mockRejectedValue(new AxiosError('refused', undefined, undefined, undefined, {
        status, statusText: '', data: {}, headers, config: { headers: new AxiosHeaders() },
    }))
    const wrapper = mount(AdminLoginPage, { global: { stubs: { RouterLink: true } } })
    await wrapper.get('#username').setValue('root')
    await wrapper.get('#password').setValue('wrong')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    return wrapper.get('[role=alert]')
}

afterEach(() => vi.clearAllMocks())

describe('AdminLoginPage', () => {
    it('says how many minutes a locked sign-in has to wait', async () => {
        expect((await alertAfter(429, { 'retry-after': '290' })).text()).toContain('Try again in 5 minutes.')
    })

    it('names no time when the server sent none', async () => {
        expect((await alertAfter(429)).text()).toContain('Try again later.')
    })

    it('offers a banned visitor the contact form', async () => {
        const alert = await alertAfter(403)
        expect(alert.text()).toContain('Only an admin can remove the ban.')
        expect(alert.get('button').text()).toBe('Contact an admin')
    })
})
