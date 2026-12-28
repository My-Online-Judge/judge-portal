// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { AxiosError, AxiosHeaders } from 'axios'

const h = vi.hoisted(() => ({ sendContact: vi.fn(), toast: vi.fn() }))
vi.mock('@/services/securityService', () => ({ default: { sendContact: h.sendContact } }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ triggerToast: h.toast }) }))

import ContactAdmin from '../ContactAdmin.vue'

let wrapper: VueWrapper

const field = (tag: string) => document.body.querySelector(`form ${tag}`) as HTMLInputElement
const submit = () => document.body.querySelector('form button[type=submit]') as HTMLButtonElement
async function type(tag: string, value: string) {
    field(tag).value = value
    field(tag).dispatchEvent(new Event('input'))
    await flushPromises()
}
async function fillAndSend() {
    await type('textarea', ' please unban me ')
    await type('input', 'me@example.com')
    document.body.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
}

beforeEach(async () => {
    wrapper = mount(ContactAdmin, { attachTo: document.body })
    await wrapper.get('button').trigger('click')
    await flushPromises()
})
afterEach(() => {
    wrapper.unmount()
    document.body.innerHTML = ''
    vi.clearAllMocks()
})

describe('ContactAdmin', () => {
    it('sends the trimmed message and closes', async () => {
        h.sendContact.mockResolvedValue({})
        expect(submit().disabled).toBe(true)
        await fillAndSend()
        expect(h.sendContact).toHaveBeenCalledWith({ message: 'please unban me', replyTo: 'me@example.com' })
        expect(h.toast).toHaveBeenCalledWith('Message sent to the admins', 'success')
        expect(document.body.querySelector('form')).toBeNull()
    })

    it('keeps the text and says how long to wait after too many messages', async () => {
        h.sendContact.mockRejectedValue(new AxiosError('limited', undefined, undefined, undefined, {
            status: 429, statusText: '', data: {}, headers: { 'retry-after': '1500' }, config: { headers: new AxiosHeaders() },
        }))
        await fillAndSend()
        expect(document.body.querySelector('[role=alert]')?.textContent).toContain('Try again in 25 minutes.')
        expect(field('textarea').value).toBe(' please unban me ')
        expect(submit().disabled).toBe(false)
    })

    it('says so when the message could not be sent', async () => {
        h.sendContact.mockRejectedValue(new Error('down'))
        await fillAndSend()
        expect(document.body.querySelector('[role=alert]')?.textContent).toContain("Couldn't send the message.")
    })
})
