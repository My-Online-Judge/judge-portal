// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { AxiosError, type AxiosResponse } from 'axios'
import JSZip from 'jszip'

const h = vi.hoisted(() => ({ create: vi.fn(), importPackage: vi.fn(), bySlug: vi.fn(), push: vi.fn(), toast: vi.fn(), sent: [] as { dto: unknown; file: File }[] }))

vi.mock('vue-router', () => ({ useRouter: () => ({ push: h.push }), onBeforeRouteLeave: vi.fn() }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ triggerToast: h.toast, success: h.toast }) }))
vi.mock('@/services/problemService', () => ({
    default: { create: h.create, getProblemBySlug: h.bySlug, importPackage: h.importPackage, getTags: () => Promise.resolve({ data: { data: [] } }) },
    buildProblemFormData: (dto: unknown, file: File) => {
        h.sent.push({ dto, file })
        return new FormData()
    },
}))
vi.mock('@/api/refreshSession', () => ({ ensureFreshSession: vi.fn() }))
// Tiptap needs a real layout: a plain box with the same contract stands in.
vi.mock('@/components/admin/editor/RichTextEditor.vue', () => ({
    default: {
        props: ['modelValue', 'invalid', 'labelledby', 'describedby', 'placeholder'],
        emits: ['update:modelValue'],
        template: `<textarea :data-editor="labelledby" :aria-invalid="invalid || undefined" :value="modelValue"
            @input="$emit('update:modelValue', $event.target.value)" />`,
    },
}))

import { Select } from '@/components/ui/select'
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
    const input = w.get('input[aria-label="Choose a test-case .zip"]')
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await vi.waitFor(() => expect(w.find('[data-testid="zip-summary"]').exists() || w.find('[role="alert"]').exists()).toBe(true))
    return file
}
const failWith = (status?: number, message = '') =>
    new AxiosError('x', 'E', undefined, undefined, status ? ({ status, data: { message } } as AxiosResponse) : undefined)

const problemJson = {
    title: 'Pairs', problemSlug: 'count-pairs', subject: 'Count', description: '<p>d</p>', timeLimit: 2000, memoryLimit: 128,
    hardnessLevel: 2, inputDescription: '<p>i</p>', outputDescription: '<p>o</p>', sampleInput: '1', sampleOutput: '2',
    hint: '<p>h</p>', status: 'INACTIVE', tags: ['hashing'],
}
const pickPackage = async (problem: object = problemJson, checker?: string, extra: object = {}) => {
    const zip = new JSZip()
    zip.file('problem.json', JSON.stringify({ schemaVersion: 1, problem, samples: ['1'], ...extra }))
    if (checker) zip.file('spj.cpp', checker)
    for (const n of ['1.in', '1.out', '2.in', '2.out']) zip.file(`testcases/${n}`, n)
    await pickFile(new File([await zip.generateAsync({ type: 'arraybuffer' })], 'pairs.zip'))
}
const pickFile = async (file: File) => {
    const input = w.get('input[aria-label="Choose a problem package"]')
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
}
const loaded = () => vi.waitFor(() => expect(h.toast).toHaveBeenCalledWith('Package loaded', expect.anything()))
const sentPackage = async () => {
    const zip = await JSZip.loadAsync(await (h.importPackage.mock.calls[0]![0] as File).arrayBuffer())
    return { zip, json: JSON.parse(await zip.file('problem.json')!.async('string')) }
}

beforeEach(() => {
    h.create.mockReset().mockResolvedValue({})
    h.importPackage.mockReset().mockResolvedValue({})
    h.bySlug.mockReset().mockRejectedValue(failWith(404))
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

        await w.get('[aria-label="Remove .zip"]').trigger('click')
        expect(value('#tc-in-0')).toBe('typed')
    })

    it('lists the test cases of a package with their content', async () => {
        await pickPackage()
        await loaded()
        const cases = () => w.findAll('[aria-label="Test cases in the .zip"] li')
        await vi.waitFor(() => expect(cases()).toHaveLength(2))
        expect(cases()[0]!.text()).toContain('Shown to solvers')
        expect(cases()[1]!.text()).not.toContain('Shown to solvers')
        expect(cases()[1]!.findAll('pre').map((pre) => pre.text())).toEqual(['2.in', '2.out'])
    })

    it('says why a zip is refused and keeps the typed pairs', async () => {
        await pickZip(['1.in'])
        expect(w.get('[role="alert"]').text()).toContain('no pair such as 1.in with 1.out')
        expect(w.find('#tc-in-0').exists()).toBe(true)
    })

    it('puts a taken slug on its field before sending anything, and keeps the form', async () => {
        h.bySlug.mockResolvedValue({})
        await fillFields()
        await button('Copy from sample')!.trigger('click')
        await submit()
        await vi.waitFor(() => expect(w.find('#pf-problemSlug-error').exists()).toBe(true))
        expect(w.get('#pf-problemSlug-error').text()).toContain('already exists')
        expect(document.activeElement?.id).toBe('pf-slug')
        expect(value('#pf-title')).toBe('Tổng hai số')
        expect(h.create).not.toHaveBeenCalled()
    })

    it('shows what the server said when it refuses something else', async () => {
        h.create.mockRejectedValue(failWith(400, 'Title must be at most 255 characters'))
        await fillFields()
        await button('Copy from sample')!.trigger('click')
        await submitAndSend()
        expect(h.toast).toHaveBeenCalledWith('Title must be at most 255 characters', 'error')
        expect(w.find('#pf-problemSlug-error').exists()).toBe(false)
    })

    it('sends nothing when the server cannot be reached', async () => {
        h.bySlug.mockRejectedValue(failWith())
        await fillFields()
        await button('Copy from sample')!.trigger('click')
        await submit()
        expect(h.toast).toHaveBeenCalledWith('Could not create the problem. Check your connection and try again.', 'error')
        expect(h.create).not.toHaveBeenCalled()
        expect(value('#pf-title')).toBe('Tổng hai số')
    })

    it.each([
        ['did create the problem', () => Promise.resolve({}), 'Problem created'],
        ['did not create it', () => Promise.reject(failWith(404)), 'Could not create the problem.'],
        ['cannot be asked', () => Promise.reject(failWith()), 'The problem may have been created. Check the problems list before trying again.'],
    ])('after a lost answer, tells when the server %s', async (_name, lookup, message) => {
        h.bySlug.mockRejectedValueOnce(failWith(404)).mockImplementationOnce(lookup)
        h.create.mockRejectedValue(failWith())
        await fillFields()
        await button('Copy from sample')!.trigger('click')
        await submitAndSend()
        expect(h.toast).toHaveBeenLastCalledWith(message, expect.any(String))
    })

    it('sends one request for two clicks', async () => {
        h.create.mockReturnValue(new Promise(() => {}))
        await fillFields()
        await button('Copy from sample')!.trigger('click')
        await submit()
        await submitAndSend()
        expect(h.create).toHaveBeenCalledTimes(1)
    })

    it('fills the form from a package and creates nothing', async () => {
        await pickPackage()
        await loaded()
        expect(value('#pf-title')).toBe('Pairs')
        expect(value('#pf-slug')).toBe('count-pairs')
        expect(value('#pf-time')).toBe('2000')
        expect(w.get('[data-testid="zip-summary"]').text()).toContain('2 test cases, 1 shown to solvers')
        expect(w.findAll('details').find((d) => d.text().startsWith('Hint'))!.attributes('open')).toBeDefined()
        expect(h.importPackage).not.toHaveBeenCalled()
        expect(h.create).not.toHaveBeenCalled()
    })

    it('creates the problem as edited, with the samples and checker of the package', async () => {
        await pickPackage(problemJson, 'int main(){}')
        await loaded()
        await set('#pf-title', 'Pairs, renamed')
        await submit()
        await vi.waitFor(() => expect(h.importPackage).toHaveBeenCalled())
        const { zip, json } = await sentPackage()
        expect(json).toMatchObject({ schemaVersion: 1, samples: ['1'], problem: { title: 'Pairs, renamed', problemSlug: 'count-pairs', status: 0 } })
        expect(await zip.file('spj.cpp')!.async('string')).toBe('int main(){}')
        expect(await zip.file('testcases/2.out')!.async('string')).toBe('2.out')
        expect(h.create).not.toHaveBeenCalled()
    })

    it('sends points as a package even without a sample or a checker', async () => {
        await pickPackage(problemJson, undefined, { samples: [], points: { 2: { points: 100, subtask: null } } })
        await loaded()
        await submit()
        await vi.waitFor(() => expect(h.importPackage).toHaveBeenCalled())
        expect((await sentPackage()).json.points).toEqual({ 2: { points: 100, subtask: null } })
        expect(h.create).not.toHaveBeenCalled()
    })

    it('puts a slug the import refuses on its field', async () => {
        h.importPackage.mockRejectedValue(failWith(409, 'taken'))
        await pickPackage()
        await loaded()
        await submit()
        await vi.waitFor(() => expect(w.find('#pf-problemSlug-error').exists()).toBe(true))
    })

    it('keeps the checker for other test cases, until it is removed', async () => {
        await pickPackage(problemJson, 'int main(){}')
        await loaded()
        await w.get('[aria-label="Remove .zip"]').trigger('click')
        await button('Copy from sample')!.trigger('click')
        await submit()
        await vi.waitFor(() => expect(h.importPackage).toHaveBeenCalled())
        const { zip, json } = await sentPackage()
        expect(json.samples).toEqual([])
        expect(await zip.file('testcases/1.in')!.async('string')).toBe('1')
        expect(zip.file('spj.cpp')).not.toBeNull()

        await w.get('[aria-label="Remove checker"]').trigger('click')
        await submitAndSend()
        expect(h.importPackage).toHaveBeenCalledTimes(1)
    })

    it('asks before a package replaces what was typed', async () => {
        await set('#pf-title', 'Mine')
        await pickPackage()
        await vi.waitFor(() => expect(document.body.textContent).toContain("Replace what you've entered?"))
        expect(value('#pf-title')).toBe('Mine')
        const replace = [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Replace')!
        replace.click()
        await flushPromises()
        expect(value('#pf-title')).toBe('Pairs')
    })

    it('discards an imported package whole', async () => {
        await pickPackage(problemJson, 'int main(){}')
        await loaded()
        await button('Discard')!.trigger('click')
        expect(value('#pf-title')).toBe('')
        expect(w.find('[data-testid="zip-summary"]').exists()).toBe(false)
        expect(w.find('[data-testid="checker-summary"]').exists()).toBe(false)
    })

    it('fills the form from a Polygon package, says what to check, and creates it once the rest is filled in', async () => {
        const zip = new JSZip()
        zip.file('problem.xml', `<problem short-name="two-sum"><names><name language="english" value="Two Sum"/></names>
            <statements><statement language="english" path="s/problem.html" type="text/html"/></statements>
            <judging input-file="sum.inp" output-file=""><testset name="tests"><time-limit>1000</time-limit><memory-limit>268435456</memory-limit>
            <input-path-pattern>tests/%02d</input-path-pattern><answer-path-pattern>tests/%02d.a</answer-path-pattern>
            <tests><test sample="true" points="100"/></tests></testset></judging>
            <assets><checker><source path="files/check.cpp" type="cpp.g++17"/></checker></assets></problem>`)
        zip.file('s/problem.html', `<div class="problem-statement"><div class="legend">a</div><div class="input-specification">b</div>
            <div class="output-specification">c</div></div>`)
        zip.file('files/check.cpp', 'int main(){}')
        zip.file('tests/01', '1 2')
        zip.file('tests/01.a', '3')
        await pickFile(new File([await zip.generateAsync({ type: 'arraybuffer' })], 'two-sum-7.zip'))
        await loaded()
        expect(w.get('[role="status"]').text()).toContain('sum.inp')

        await submit()
        expect(h.toast).toHaveBeenCalledWith('Fix 2 fields to continue', 'error') // Polygon knows no subject or difficulty
        await set('#pf-subject', 'Math')
        w.findAllComponents(Select).find((s) => s.find('#pf-difficulty').exists())!.vm.$emit('update:modelValue', '2')
        await submit()
        await vi.waitFor(() => expect(h.importPackage).toHaveBeenCalled())
        const { zip: sent, json } = await sentPackage()
        expect(json).toMatchObject({
            schemaVersion: 1, samples: ['1'], points: { 1: { points: 100, subtask: null } },
            problem: { title: 'Two Sum', problemSlug: 'two-sum', subject: 'Math', hardnessLevel: 2, description: 'a', sampleInput: '1 2' },
        })
        expect(await sent.file('spj.cpp')!.async('string')).toBe('int main(){}')
    })

    it('drops the notes of a package with the package', async () => {
        const zip = new JSZip()
        zip.file('problem.xml', `<problem><judging><testset><input-path-pattern>%d</input-path-pattern>
            <answer-path-pattern>%d.a</answer-path-pattern><tests><test/></tests></testset></judging></problem>`)
        zip.file('1', 'x')
        zip.file('1.a', 'y')
        await pickFile(new File([await zip.generateAsync({ type: 'arraybuffer' })], 'bare.zip'))
        await loaded()
        expect(w.find('[role="status"]').exists()).toBe(true)
        await button('Discard')!.trigger('click')
        expect(w.find('[role="status"]').exists()).toBe(false)
    })

    it('shows one Create button at a time', async () => {
        const creates = () => w.findAll('button').filter((b) => b.text().startsWith('Create problem')).length
        expect(creates()).toBe(1)
        await set('#pf-title', 'x')
        expect(creates()).toBe(1)
    })
})
