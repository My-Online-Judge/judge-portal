// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const h = vi.hoisted(() => ({ update: vi.fn() }))
vi.mock('@/services/userService', () => ({ default: { updateOwnName: h.update } }))

import DisplayNameForm from '../DisplayNameForm.vue'
import { useAuthStore } from '@/stores/auth'

function mountForm() {
    setActivePinia(createPinia())
    useAuthStore().user = { id: 'me', name: 'Old', username: 'alice' } as never
    return mount(DisplayNameForm)
}
afterEach(() => vi.clearAllMocks())

it('saves the trimmed name and updates the header', async () => {
    h.update.mockResolvedValue({})
    const w = mountForm()
    await w.get('#display-name').setValue('  New name ')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(h.update).toHaveBeenCalledWith('New name')
    expect(useAuthStore().user?.name).toBe('New name')
})

it('sends nothing for a blank or unchanged name', async () => {
    const w = mountForm()
    for (const name of ['   ', 'Old ']) {
        await w.get('#display-name').setValue(name)
        await w.get('form').trigger('submit')
    }
    expect(h.update).not.toHaveBeenCalled()
})

it('keeps the old name when saving fails', async () => {
    h.update.mockRejectedValue(new Error('down'))
    const w = mountForm()
    await w.get('#display-name').setValue('New')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(w.get('[role=alert]').text()).toContain("Couldn't save your name")
    expect(useAuthStore().user?.name).toBe('Old')
})
