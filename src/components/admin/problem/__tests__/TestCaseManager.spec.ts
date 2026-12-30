// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import TestCaseManager from '../TestCaseManager.vue'
import { useToast } from '@/composables/useToast'
import type { TestCaseSummary } from '@/types/testCase'
import { fullResponseFixture, summaryFixture } from '@/services/__tests__/testCaseFixtures'

const svc = vi.hoisted(() => ({
    getTestCases: vi.fn(),
    getTestCase: vi.fn(),
    addTestCase: vi.fn(),
    updateTestCase: vi.fn(),
    setSample: vi.fn(),
    setPoints: vi.fn(),
    importTestCases: vi.fn(),
    remove: vi.fn(),
}))
vi.mock('@/services/testCaseService', () => ({ default: svc }))

const tc = (id: string, sample = false): TestCaseSummary => ({
    id, name: id, sample, inputSize: 3, outputSize: 1, inputPreview: '1 2', outputPreview: '3', points: 0, subtask: null,
})

let wrapper: VueWrapper | undefined

async function mountManager(rows: TestCaseSummary[]) {
    svc.getTestCases.mockResolvedValue({ data: { data: rows } })
    wrapper = mount(TestCaseManager, { attachTo: document.body, props: { slug: 'sum', canManage: true } })
    await flushPromises()
    return wrapper
}

const toggle = (name: string) =>
    document.body.querySelector(`[role="switch"][aria-label="Sample test ${name}"]`) as HTMLElement
const button = (text: string) =>
    [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === text) as HTMLButtonElement

beforeEach(() => {
    Object.values(svc).forEach((m) => m.mockReset())
})
afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    document.body.innerHTML = ''
})

describe('TestCaseManager', () => {
    it('summaryCounts', async () => {
        await mountManager([tc('01', true), tc('02'), tc('03')])
        expect(document.body.textContent).toContain('3 tests: 1 sample, 2 hidden')
    })

    it('hiddenToOpenAsksFirst', async () => {
        await mountManager([tc('01'), tc('02')])
        toggle('01').click()
        await nextTick()
        expect(document.body.textContent).toContain('Make test case 01 a sample?')
        expect(svc.setSample).not.toHaveBeenCalled()
        svc.setSample.mockResolvedValue({ data: { data: tc('01', true) } })
        button('Make sample').click()
        await flushPromises()
        expect(svc.setSample).toHaveBeenCalledWith('sum', '01', true)
        expect(document.body.textContent).toContain('2 tests: 1 sample, 1 hidden')
    })

    it('cancelKeepsTheSwitchOffAndAsksAgainNextTime', async () => {
        await mountManager([tc('01')])
        for (let i = 0; i < 2; i++) {
            toggle('01').click()
            await flushPromises()
            expect(document.body.textContent).toContain('Make test case 01 a sample?')
            button('Cancel').click()
            await flushPromises()
            expect(document.body.textContent).not.toContain('Make test case 01 a sample?')
            expect(toggle('01').getAttribute('aria-checked')).toBe('false')
        }
        expect(svc.setSample).not.toHaveBeenCalled()
    })

    it('openToHiddenAppliesImmediately', async () => {
        await mountManager([tc('01', true)])
        svc.setSample.mockResolvedValue({ data: { data: tc('01', false) } })
        toggle('01').click()
        await flushPromises()
        expect(document.body.textContent).not.toContain('Make test case')
        expect(svc.setSample).toHaveBeenCalledWith('sum', '01', false)
        expect(document.body.textContent).toContain('1 test: 0 sample, 1 hidden')
    })

    it.each([
        ['a TestCaseSummary', () => summaryFixture({ id: '01', name: '01', sample: false })],
        ['a full TestCaseResponse', () => fullResponseFixture({ id: '01', name: '01', sample: false })],
        ['an empty body', () => undefined],
    ])('toggleKeepsTheRowRenderedWhenTheResponseIs %s', async (_label, body) => {
        await mountManager([tc('01', true)])
        svc.setSample.mockResolvedValue({ data: { data: body() } })
        toggle('01').click()
        await flushPromises()
        expect(document.body.textContent).toContain('1 test: 0 sample, 1 hidden')
        expect(document.body.textContent).toContain('Hidden')
        expect(document.body.textContent).toContain('1 2')
        expect(document.body.textContent).toContain('3 B')
    })

    it('switchShowsSavingThenSettles', async () => {
        await mountManager([tc('01', true)])
        let release!: (v: unknown) => void
        svc.setSample.mockReturnValue(new Promise((r) => { release = r }))
        toggle('01').click()
        await nextTick()
        // Optimistic: the switch has already flipped and says it is saving.
        expect(toggle('01').getAttribute('aria-checked')).toBe('false')
        expect(document.body.textContent).toContain('Saving')
        release({ data: { data: tc('01', false) } })
        await flushPromises()
        expect(document.body.textContent).not.toContain('Saving')
        expect(document.body.textContent).toContain('Hidden')
    })

    it('dropZoneHighlightsOnDragover', async () => {
        await mountManager([tc('01')])
        const card = wrapper!.get('section')
        await card.trigger('dragover', { dataTransfer: { types: ['Files'], files: [] } })
        expect(document.body.textContent).toContain('Drop to import')
        await card.trigger('dragleave', { relatedTarget: null })
        expect(document.body.textContent).not.toContain('Drop to import')
    })

    it('droppedZipAsksToImport', async () => {
        await mountManager([tc('01')])
        const card = wrapper!.get('section')
        const file = new File(['x'], 'tests.zip', { type: 'application/zip' })
        await card.trigger('dragover', { dataTransfer: { types: ['Files'], files: [file] } })
        await card.trigger('drop', { dataTransfer: { types: ['Files'], files: [file] } })
        await flushPromises()
        expect(document.body.textContent).toContain('Import test cases from tests.zip?')
        expect(svc.importTestCases).not.toHaveBeenCalled()
    })

    const pointsField = (name: string) => document.body.querySelector(`[aria-label="Points for test ${name}"]`) as HTMLInputElement
    const typePoints = async (name: string, value: string) => {
        button('Points').click()
        await flushPromises()
        pointsField(name).value = value
        pointsField(name).dispatchEvent(new Event('input', { bubbles: true }))
        await nextTick()
        button('Save').click()
        await flushPromises()
    }

    it('savingPointsReloadsTheListAndShowsThem', async () => {
        await mountManager([tc('01'), tc('02')])
        expect(document.body.textContent).not.toContain('points')
        svc.setPoints.mockResolvedValue({ data: {} })
        svc.getTestCases.mockResolvedValue({ data: { data: [{ ...tc('01'), points: 40, subtask: 2 }, tc('02')] } })

        await typePoints('01', '40')

        expect(svc.setPoints).toHaveBeenCalledWith('sum', { '01': { points: 40, subtask: null } })
        expect(document.body.textContent).toContain('2 tests: 0 sample, 2 hidden, 40 points')
        expect(document.body.textContent).toContain('Subtask 2')
        expect(pointsField('01')).toBeNull()
    })

    it('aFailedSaveKeepsTheDialogAndWhatWasTyped', async () => {
        await mountManager([tc('01')])
        svc.setPoints.mockRejectedValue(new Error('boom'))

        await typePoints('01', '40')

        expect(pointsField('01').value).toBe('40')
        expect(useToast().toasts.value.some((t) => t.type === 'error')).toBe(true)
        expect(svc.getTestCases).toHaveBeenCalledTimes(1)
    })

    it('switchRevertsOnError', async () => {
        await mountManager([tc('01', true)])
        svc.setSample.mockRejectedValue(new Error('boom'))
        toggle('01').click()
        await flushPromises()
        expect(toggle('01').getAttribute('aria-checked')).toBe('true')
        expect(toggle('01').hasAttribute('disabled')).toBe(false)
        expect(useToast().toasts.value.some((t) => t.type === 'error')).toBe(true)
    })
})
