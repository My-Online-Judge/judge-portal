// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const h = vi.hoisted(() => ({ getLanguages: vi.fn() }))
vi.mock('@/services/languageService', () => ({ default: { getLanguages: h.getLanguages } }))
import HelpPage from '../HelpPage.vue'

beforeEach(() => { h.getLanguages.mockReset(); setActivePinia(createPinia()) })

it('lists each language with its file name and compile command', async () => {
    h.getLanguages.mockResolvedValue({ data: { data: [{ id: '1', name: 'C++', srcName: 'main.cpp', exeName: 'main', compileCommand: 'g++ {src_path} -o {exe_path}' }] } })
    const w = mount(HelpPage)
    await flushPromises()
    expect(w.text()).toContain('g++ main.cpp -o main')
})

it('keeps the verdicts and offers a retry when the languages fail to load', async () => {
    h.getLanguages.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce({ data: { data: [] } })
    const w = mount(HelpPage)
    await flushPromises()
    expect(w.text()).toContain('Wrong answer')
    await w.findAll('button').find((b) => b.text() === 'Retry')!.trigger('click')
    await flushPromises()
    expect(w.text()).toContain('No languages available')
})
