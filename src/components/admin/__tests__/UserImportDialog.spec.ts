// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { AxiosError, AxiosHeaders } from 'axios'

const h = vi.hoisted(() => ({ importUsers: vi.fn(), downloadCsv: vi.fn() }))
vi.mock('@/services/userService', () => ({ default: { importUsers: h.importUsers } }))
vi.mock('@/lib/csv', async (original) => ({ ...(await original<typeof import('@/lib/csv')>()), downloadCsv: h.downloadCsv }))

import UserImportDialog from '../UserImportDialog.vue'

const button = (text: string) =>
    [...document.body.querySelectorAll('button')].find((b) => b.textContent?.includes(text)) as HTMLButtonElement
const refusal = (status: number, data: unknown) => new AxiosError('refused', undefined, undefined, undefined, {
    status, statusText: '', data, headers: {}, config: { headers: new AxiosHeaders() },
})

let wrapper: VueWrapper

async function choose(text: string) {
    const input = document.body.querySelector<HTMLInputElement>('input[type=file]')!
    Object.defineProperty(input, 'files', { configurable: true, value: [{ name: 'users.csv', size: text.length, text: () => Promise.resolve(text) }] })
    input.dispatchEvent(new Event('change'))
    await flushPromises()
}

beforeEach(async () => {
    wrapper = mount(UserImportDialog, { props: { open: true }, attachTo: document.body })
    await flushPromises()
})
afterEach(() => {
    wrapper.unmount()
    document.body.innerHTML = ''
    vi.clearAllMocks()
})

describe('UserImportDialog', () => {
    it('sends the rows once on a double click, then offers their passwords', async () => {
        let answer = (_: unknown) => {}
        h.importUsers.mockReturnValue(new Promise((resolve) => { answer = resolve }))
        await choose('username,email\nalice,a@x.io\n')
        button('Import 1 user').click()
        button('Import').click()
        answer({ data: { data: 1 } })
        await flushPromises()

        expect(h.importUsers).toHaveBeenCalledTimes(1)
        expect(wrapper.emitted('imported')).toHaveLength(1)
        button('Download passwords').click()
        const sent = h.importUsers.mock.calls[0]![0][0]
        expect(h.downloadCsv.mock.calls[0]![1]).toContain(`alice,alice,a@x.io,${sent.password}`)
    })

    it("shows the server's row errors beside their rows", async () => {
        h.importUsers.mockRejectedValue(refusal(400, { code: 'USERS_IMPORT_INVALID', errors: { 2: 'Username already exists' } }))
        await choose('username,email\nalice,a@x.io\nbob,b@x.io\n')
        button('Import 2 users').click()
        await flushPromises()

        const rows = document.body.querySelectorAll('tbody tr')
        expect(rows[0]!.textContent).not.toContain('already exists')
        expect(rows[1]!.textContent).toContain('Username already exists')
        expect(button('Import 2 users').disabled).toBe(true)
    })

    it('keeps the generated passwords when the answer never came', async () => {
        h.importUsers.mockRejectedValue(new AxiosError('timeout'))
        await choose('username,email\nalice,a@x.io\n')
        button('Import 1 user').click()
        await flushPromises()

        expect(document.body.textContent).toContain('may have been created')
        expect(button('Download passwords')).toBeDefined()
    })

    it('refuses a file with a role column', async () => {
        await choose('username,email,role\nalice,a@x.io,SYS_ROOT\n')
        expect(document.body.querySelector('[role=alert]')?.textContent).toContain('Unknown column "role"')
        expect(button('Import users').disabled).toBe(true)
    })
})
