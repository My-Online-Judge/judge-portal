// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

const h = vi.hoisted(() => ({ getMe: vi.fn(), list: vi.fn() }))
vi.mock('@/services/authService', () => ({ default: { getMe: h.getMe, logout: vi.fn() } }))
vi.mock('@/services/submissionService', () => ({ default: { getSubmissionsByUser: h.list } }))
import MySubmissionsPage from '../MySubmissionsPage.vue'

const mountPage = () => mount(MySubmissionsPage, {
    global: { stubs: { RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' }, LoginModal: true, SubmissionDetailDialog: true, PaginationFooter: true } },
})
const signIn = (id: string) => h.getMe.mockResolvedValue({ data: { data: { id, username: id, permissions: [] } } })
const answer = (rows: unknown[]) => ({ data: { data: rows, pagination: { page: 0, size: 10, totalElements: rows.length, totalPages: 1 } } })
const row = { id: 'sub-00001', status: 0, problemSlug: 'a-plus-b', createdAt: '2026-10-20T08:00:00Z', cpuTime: 1, memory: 0, language: { name: 'C++' } }

beforeEach(() => { h.getMe.mockReset(); h.list.mockReset(); setActivePinia(createPinia()) })

it('lists submissions to every problem, linked, without Load code', async () => {
    signIn('u1')
    h.list.mockResolvedValue(answer([row]))
    const w = mountPage()
    expect(w.text()).not.toContain('Log in')
    await flushPromises()
    expect(h.list).toHaveBeenCalledWith(expect.anything(), 'u1', 0, 10)
    expect(w.get('td a').attributes('href')).toBe('/problems/a-plus-b')
    expect(w.text()).not.toContain('Load code')
})

it('opens the detail from the row but not from its problem link', async () => {
    signIn('u1')
    h.list.mockResolvedValue(answer([row]))
    const w = mountPage()
    await flushPromises()
    const dialog = () => w.findComponent({ name: 'SubmissionDetailDialog' })
    await w.get('td a').trigger('click')
    expect(dialog().props('open')).toBe(false)
    await w.get('tbody tr').trigger('click')
    expect(dialog().props('open')).toBe(true)
})

it('goes back to the first page when the page size changes', async () => {
    signIn('u1')
    h.list.mockResolvedValue(answer([row]))
    const w = mountPage()
    await flushPromises()
    const footer = w.findComponent({ name: 'PaginationFooter' })
    footer.vm.$emit('change-page', 2)
    await flushPromises()
    expect(h.list).toHaveBeenLastCalledWith(expect.anything(), 'u1', 2, 10)
    footer.vm.$emit('update:size', 20)
    await flushPromises()
    expect(h.list).toHaveBeenLastCalledWith(expect.anything(), 'u1', 0, 20)
})

it('points to the problems when there is no submission yet', async () => {
    signIn('u1')
    h.list.mockResolvedValue(answer([]))
    const w = mountPage()
    await flushPromises()
    expect(w.text()).toContain('No submissions yet')
    expect(w.get('a').attributes('href')).toBe('/problems')
})

it('asks a signed-out reader to log in and reads nothing', async () => {
    h.getMe.mockRejectedValue({ response: { status: 401 } })
    const w = mountPage()
    await flushPromises()
    expect(w.text()).toContain('Log in to see your submissions')
    expect(h.list).not.toHaveBeenCalled()
})

it('offers a retry when the list fails to load', async () => {
    signIn('u1')
    h.list.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(answer([row]))
    const w = mountPage()
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Retry')!.trigger('click')
    await flushPromises()
    expect(w.text()).toContain('a-plus-b')
})
