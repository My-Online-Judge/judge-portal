// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'

const h = vi.hoisted(() => ({ getGoogleAuthUrl: vi.fn(), login: vi.fn(), getMe: vi.fn() }))
vi.mock('@/services/authService', () => ({ default: { getGoogleAuthUrl: h.getGoogleAuthUrl, login: h.login, getMe: h.getMe } }))

import LoginModal from '../LoginModal.vue'

const open = () => mount(LoginModal, {
    props: { open: true }, attachTo: document.body, global: { plugins: [createPinia()], stubs: { RouterLink: true } },
})

const googleButton = () =>
    [...document.body.querySelectorAll('button')].find((b) => b.textContent?.includes('Google') && !b.textContent.includes('New here')) as HTMLButtonElement

afterEach(() => {
    document.body.innerHTML = ''
    vi.clearAllMocks()
})

describe('LoginModal', () => {
    it('shows the inline alert when Google sign-in cannot start', async () => {
        h.getGoogleAuthUrl.mockRejectedValue(new Error('down'))
        vi.spyOn(console, 'error').mockImplementation(() => {})
        const w = open()
        await flushPromises()
        googleButton().click()
        await flushPromises()
        const alert = document.body.querySelector('[role=alert]')
        expect(alert?.textContent).toContain("Couldn't start Google sign-in. Try again.")
        expect(googleButton().disabled).toBe(false)
        w.unmount()
    })

    it('shows "Opening Google…" and disables the button while redirecting', async () => {
        h.getGoogleAuthUrl.mockReturnValue(new Promise(() => {}))
        const w = open()
        await flushPromises()
        googleButton().click()
        await flushPromises()
        const btn = googleButton()
        expect(btn.textContent).toContain('Opening Google…')
        expect(btn.disabled).toBe(true)
        expect(btn.getAttribute('aria-busy')).toBe('true')
        w.unmount()
    })

    it('signs a contestant in with a password on Enter, once, and closes', async () => {
        h.login.mockResolvedValue({})
        h.getMe.mockResolvedValue({ data: { data: { id: 'u1', username: 'alice' } } })
        const w = open()
        await flushPromises()
        for (const [id, value] of [['username', 'alice'], ['password', 'Secret12']]) {
            const field = document.body.querySelector<HTMLInputElement>(`#${id}`)!
            field.value = value!
            field.dispatchEvent(new Event('input', { bubbles: true }))
        }
        await flushPromises()
        const password = document.body.querySelector('#password')!
        password.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
        password.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
        await flushPromises()
        expect(h.login).toHaveBeenCalledTimes(1)
        expect(h.login).toHaveBeenCalledWith('alice', 'Secret12')
        expect(w.emitted('update:open')).toEqual([[false]])
        w.unmount()
    })
})
