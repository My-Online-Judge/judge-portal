// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import TestCasePointsDialog from '../TestCasePointsDialog.vue'
import { summaryFixture } from '@/services/__tests__/testCaseFixtures'

let wrapper: VueWrapper | undefined

const testCases = [
    summaryFixture({ id: 'a', name: '1' }),
    summaryFixture({ id: 'b', name: '2', sample: false, points: 60, subtask: 1 }),
]
async function mountDialog(props: Record<string, unknown> = {}) {
    wrapper = mount(TestCasePointsDialog, { attachTo: document.body, props: { open: true, testCases, ...props } })
    await nextTick()
    return wrapper
}

const button = (text: string) =>
    [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === text) as HTMLButtonElement
const field = (label: string) => document.body.querySelector(`[aria-label="${label}"]`) as HTMLInputElement
async function type(label: string, value: string) {
    field(label).value = value
    field(label).dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
}

afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    document.body.innerHTML = ''
})

describe('TestCasePointsDialog', () => {
    it('shows the points, the subtasks and the total', async () => {
        await mountDialog()
        expect(field('Points for test 1').value).toBe('0')
        expect(field('Subtask for test 1').value).toBe('')
        expect(field('Points for test 2').value).toBe('60')
        expect(field('Subtask for test 2').value).toBe('1')
        expect(document.body.textContent).toContain('60 points in all')
        expect(button('Save').disabled).toBe(true)
    })

    it('saves only the tests that changed', async () => {
        const w = await mountDialog()
        await type('Points for test 1', ' 40 ')
        expect(document.body.textContent).toContain('100 points in all')
        button('Save').click()
        await nextTick()
        expect(w.emitted('save')).toEqual([[{ a: { points: 40, subtask: null } }]])
    })

    it('an emptied subtask is saved as none', async () => {
        const w = await mountDialog()
        await type('Subtask for test 2', '')
        button('Save').click()
        await nextTick()
        expect(w.emitted('save')).toEqual([[{ b: { points: 60, subtask: null } }]])
    })

    it.each([
        ['Points for test 1', ''], ['Points for test 1', '-1'], ['Points for test 1', '1.5'], ['Points for test 1', '1001'],
        ['Points for test 1', '1x'], ['Subtask for test 1', '0'], ['Subtask for test 1', '101'], ['Subtask for test 1', 'a'],
    ])('refuses %s = "%s"', async (label, value) => {
        const w = await mountDialog()
        await type(label, value)
        expect(field(label).getAttribute('aria-invalid')).toBe('true')
        expect(document.body.querySelector('[role="alert"]')!.textContent).toContain('from 0 to 1000')
        button('Save').click()
        await nextTick()
        expect(button('Save').disabled).toBe(true)
        expect(w.emitted('save')).toBeUndefined()
    })

    it('asks before dropping what was typed, and not when nothing was', async () => {
        const w = await mountDialog()
        await type('Points for test 1', '5')
        button('Cancel').click()
        await nextTick()
        expect(document.body.textContent).toContain('Discard unsaved changes?')
        expect(w.emitted('update:open')).toBeUndefined()
        button('Discard').click()
        await nextTick()
        expect(w.emitted('update:open')).toEqual([[false]])

        w.unmount()
        document.body.innerHTML = ''
        const clean = await mountDialog()
        button('Cancel').click()
        await nextTick()
        expect(clean.emitted('update:open')).toEqual([[false]])
    })

    it('keeps what was typed when the list reloads behind it', async () => {
        const w = await mountDialog()
        await type('Points for test 1', '5')
        await w.setProps({ testCases: testCases.map((tc) => ({ ...tc })) })
        expect(field('Points for test 1').value).toBe('5')
    })
})
