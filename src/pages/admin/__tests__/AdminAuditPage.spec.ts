// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

const h = vi.hoisted(() => ({ list: vi.fn() }))
vi.mock('@/services/auditService', () => ({ default: { list: h.list } }))

import AdminAuditPage from '../AdminAuditPage.vue'

const entry = { id: 'e1', createdAt: '2026-12-01T00:00:00Z', userId: 'u1', username: 'root', ip: '203.0.113.7', method: 'DELETE', path: '/api/v1/users/u2', status: 200 }

afterEach(() => vi.clearAllMocks())

it('lists who did what and whether it was accepted', async () => {
    h.list.mockResolvedValue({ data: { data: [entry, { ...entry, id: 'e2', status: 403 }] } })
    const w = mount(AdminAuditPage)
    await flushPromises()
    expect(h.list).toHaveBeenCalledWith(expect.anything(), 'identity', { page: 0, size: 20, username: undefined })
    const rows = w.findAll('tbody tr')
    expect(rows[0]!.text()).toContain('DELETE /users/u2')
    expect(rows[0]!.text()).toContain('Done')
    expect(rows[1]!.text()).toContain('Refused 403')
})

it('shows a retry when the log cannot be read', async () => {
    h.list.mockRejectedValue(new Error('down'))
    const w = mount(AdminAuditPage)
    await flushPromises()
    expect(w.text()).toContain("Couldn't load this list")
})
