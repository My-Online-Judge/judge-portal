// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const h = vi.hoisted(() => ({ getAllLanguages: vi.fn(), update: vi.fn() }))
vi.mock('@/services/languageService', () => ({ default: { getAllLanguages: h.getAllLanguages, update: h.update, getLanguages: vi.fn() } }))

import AdminLanguagesPage from '../AdminLanguagesPage.vue'
import { useLanguageStore } from '@/stores/language'

const MB = 1024 * 1024
const cpp = { id: 'l1', name: 'C++', identifier: 'cpp', compileCommand: '/usr/bin/g++ {src_path} -o {exe_path}', compileMaxMemory: 1024 * MB, disabled: false }
const php = { id: 'l2', name: 'PHP', identifier: 'php', compileCommand: null, compileMaxMemory: null, disabled: true }

let wrapper: VueWrapper
const field = <T extends Element>(id: string) => document.body.querySelector<T>(`#${id}`)
const type = async (id: string, value: string) => {
    const el = field<HTMLInputElement>(id)!
    el.value = value
    el.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
}
const save = async () => {
    document.body.querySelector('[role=dialog] form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
}

beforeEach(async () => {
    setActivePinia(createPinia())
    h.getAllLanguages.mockResolvedValue({ data: { data: [cpp, php] } })
    h.update.mockResolvedValue({})
    wrapper = mount(AdminLanguagesPage, { attachTo: document.body })
    await flushPromises()
})
afterEach(() => {
    wrapper.unmount()
    document.body.innerHTML = ''
    vi.clearAllMocks()
})

describe('AdminLanguagesPage', () => {
    it('sends memory in bytes, an empty field as no limit, and drops the cached list', async () => {
        useLanguageStore().languages = [cpp] as never
        await wrapper.get('button[aria-label="Edit C++"]').trigger('click')
        expect(field<HTMLInputElement>('language-memory')!.value).toBe('1024')
        await type('language-memory', '')
        await save()
        expect(h.update).toHaveBeenCalledWith('l1', { disabled: false, compileCommand: cpp.compileCommand, compileMaxMemory: -1 })
        expect(useLanguageStore().languages).toBeNull()
    })

    it.each([['language-memory', '-1'], ['language-memory', '15'], ['language-memory', '1.5'], ['language-command', '/usr/bin/g++']])(
        'sends nothing when %s is %j', async (id, value) => {
            await wrapper.get('button[aria-label="Edit C++"]').trigger('click')
            await type(id, value)
            await save()
            expect(h.update).not.toHaveBeenCalled()
            expect(document.body.querySelector('[role=dialog] [role=alert]')).not.toBeNull()
        })

    it('offers no compile fields for a language that is not compiled', async () => {
        await wrapper.get('button[aria-label="Edit PHP"]').trigger('click')
        expect(field('language-command')).toBeNull()
        await save()
        expect(h.update).toHaveBeenCalledWith('l2', { disabled: true, compileCommand: null, compileMaxMemory: null })
    })
})
