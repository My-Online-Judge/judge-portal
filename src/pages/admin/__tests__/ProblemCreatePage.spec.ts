// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { AxiosError, type AxiosResponse } from 'axios'
import JSZip from 'jszip'

const h = vi.hoisted(() => ({ create: vi.fn(), bySlug: vi.fn(), push: vi.fn(), toast: vi.fn(), sent: [] as { dto: unknown; file: File }[] }))

vi.mock('vue-router', () => ({ useRouter: () => ({ push: h.push }), onBeforeRouteLeave: vi.fn() }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ triggerToast: h.toast }) }))
vi.mock('@/services/problemService', () => ({
    default: { create: h.create, getProblemBySlug: h.bySlug, getTags: () => Promise.resolve({ data: { data: [] } }) },
    buildProblemFormData: (dto: unknown, file: File) => {
        h.sent.push({ dto, file })
        return new FormData()
    },
}))
vi.mock('@/components/admin/problem/ImportPackageDialog.vue', () => ({ default: { template: '<div />' } }))
// Tiptap needs a real layout: a plain box with the same contract stands in.
vi.mock('@/components/admin/editor/RichTextEditor.vue', () => ({
    default: {
        props: ['modelValue', 'invalid', 'labelledby', 'describedby', 'placeholder'],
        emits: ['update:modelValue'],
        template: `<textarea :data-editor="labelledby" :aria-invalid="invalid || undefined" :value="modelValue"
            @input="$emit('update:modelValue', $event.target.value)" />`,
    },
}))

import ProblemCreatePage from '@/pages/admin/problem/ProblemCreatePage.vue'

let w: VueWrapper
const set = (selector: string, value: string) => w.get(selector).setValue(value)
const value = (selector: string) => (w.get(selector).element as HTMLInputElement).value
const submit = async () => {
    await w.get('form').trigger('submit')
    await flushPromises()
}
// Zipping the typed pairs takes real time, so a sent form is waited for.
const submitAndSend = async () => {
    await submit()
    await vi.waitFor(() => expect(h.create).toHaveBeenCalled())
    await flushPromises()
}
const button = (text: string) => w.findAll('button').find((b) => b.text() === text)
const fillFields = async () => {
    await set('#pf-title', 'Tổng hai số')
    await set('#pf-subject', 'Add them')
    for (const key of ['description', 'inputDescription', 'outputDescription']) await set(`[data-editor="pf-${key}-label"]`, '<p>x</p>')
    await set('#pf-sample-in', '1 2')
    await set('#pf-sample-out', '3')
}
const pickZip = async (names: string[]) => {
    const zip = new JSZip()
    names.forEach((n) => zip.file(n, 'x'))
    const file = new File([await zip.generateAsync({ type: 'arraybuffer' })], 'cases.zip')
    const input = w.get('input[type="file"]')
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await vi.waitFor(() => expect(w.find('[data-testid="zip-summary"]').exists() || w.find('[role="alert"]').exists()).toBe(true))
    return file
}
const refused = (message: string) =>
    new AxiosError('x', '400', undefined, undefined, { status: 400, data: { message } } as AxiosResponse)

beforeEach(() => {
    h.create.mockReset().mockResolvedValue({})
    h.sent.length = 0
    w = mount(ProblemCreatePage, { attachTo: document.body })
})
afterEach(() => {
    w.unmount()
    vi.clearAllMocks()
})

describe('ProblemCreatePage', () => {
    it('sends nothing for an empty form, says how much is missing and goes to the first field', async () => {
        await submit()
        expect(h.create).not.toHaveBeenCalled()
        expect(h.toast).toHaveBeenCalledWith('Fix 9 fields to continue', 'error')
        expect(document.activeElement?.id).toBe('pf-title')
        expect(w.get('#pf-title').attributes('aria-describedby')).toBe('pf-title-error')
        expect(w.get('[data-editor="pf-description-label"]').attributes('aria-invalid')).toBe('true')
    })

    it('drops only the message of the field that is edited', async () => {
        await submit()
        await set('#pf-subject', 'Add them')
        expect(w.find('#pf-subject-error').exists()).toBe(false)
        expect(w.find('#pf-title-error').exists()).toBe(true)
        await set('#tc-in-0', '1')
        expect(w.find('#create-tc-error').exists()).toBe(false)
    })

    it('follows the title with the slug until the slug is edited', async () => {
        await set('#pf-title', 'Tổng hai số Đẹp')
        expect(value('#pf-slug')).toBe('tong-hai-so-dep')
        await set('#pf-slug', 'sum')
        await set('#pf-title', 'Another title')
        expect(value('#pf-slug')).toBe('sum')
    })

    it('zips the typed pairs, one of them copied from the sample', async () => {
        await fillFields()
        await button('Copy from sample')!.trigger('click')
        await submitAndSend()
        expect(h.sent[0]!.dto).toMatchObject({ title: 'Tổng hai số', problemSlug: 'tong-hai-so' })
        const sent = await JSZip.loadAsync(await h.sent[0]!.file.arrayBuffer())
        expect(await sent.file('1.in')!.async('string')).toBe('1 2')
        expect(await sent.file('1.out')!.async('string')).toBe('3')
        expect(h.push).toHaveBeenCalledWith({ name: 'AdminProblemDetail', params: { slug: 'tong-hai-so' } })
    })

    it('refuses a half-typed pair instead of dropping it', async () => {
        await fillFields()
        await button('Copy from sample')!.trigger('click')
        await button('Add test case')!.trigger('click')
        await set('#tc-in-1', '5 6')
        await submit()
        expect(h.create).not.toHaveBeenCalled()
        expect(w.get('#create-tc-error').text()).toBe('Test case 2 needs both an input and an output.')
        expect(document.activeElement?.id).toBe('tc-out-1')
    })

    it('sends the chosen zip and keeps the typed pairs behind it', async () => {
        await fillFields()
        await set('#tc-in-0', 'typed')
        const file = await pickZip(['1.in', '1.out', '2.in'])
        expect(w.get('[data-testid="zip-summary"]').text()).toContain('1 test case')
        expect(w.get('[data-testid="zip-summary"]').text()).toContain('2.in')
        expect(w.find('#tc-in-0').exists()).toBe(false)
        await submitAndSend()
        expect(h.sent[0]!.file).toBe(file)

        await button('Remove')!.trigger('click')
        expect(value('#tc-in-0')).toBe('typed')
    })

    it('says why a zip is refused and keeps the typed pairs', async () => {
        await pickZip(['1.in'])
        expect(w.get('[role="alert"]').text()).toContain('no pair such as 1.in with 1.out')
        expect(w.find('#tc-in-0').exists()).toBe(true)
    })

    it('puts a taken slug on its field and keeps the form', async () => {
        h.create.mockRejectedValue(refused('Problem slug already exists: tong-hai-so'))
        h.bySlug.mockResolvedValue({})
        await fillFields()
        await button('Copy from sample')!.trigger('click')
        await submitAndSend()
        expect(w.get('#pf-problemSlug-error').text()).toContain('already exists')
        expect(document.activeElement?.id).toBe('pf-slug')
        expect(value('#pf-title')).toBe('Tổng hai số')
        expect(h.push).not.toHaveBeenCalled()
    })

    it('shows what the server said when it refuses something else', async () => {
        h.create.mockRejectedValue(refused('Title must be at most 255 characters'))
        h.bySlug.mockRejectedValue(new Error('404'))
        await fillFields()
        await button('Copy from sample')!.trigger('click')
        await submitAndSend()
        expect(h.toast).toHaveBeenCalledWith('Title must be at most 255 characters', 'error')
        expect(w.find('#pf-problemSlug-error').exists()).toBe(false)
    })

    it('keeps the form after a failed request, and sends one request for two clicks', async () => {
        let fail!: (e: Error) => void
        h.create.mockReturnValue(new Promise((_, reject) => { fail = reject }))
        await fillFields()
        await button('Copy from sample')!.trigger('click')
        await submit()
        await submitAndSend()
        expect(h.create).toHaveBeenCalledTimes(1)
        fail(new Error('network'))
        await flushPromises()
        expect(h.toast).toHaveBeenCalledWith('Could not create the problem.', 'error')
        expect(value('#pf-title')).toBe('Tổng hai số')
    })

    it('shows one Create button at a time', async () => {
        const creates = () => w.findAll('button').filter((b) => b.text().startsWith('Create problem')).length
        expect(creates()).toBe(1)
        await set('#pf-title', 'x')
        expect(creates()).toBe(1)
    })
})
