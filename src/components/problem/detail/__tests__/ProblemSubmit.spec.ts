// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'

const h = vi.hoisted(() => ({
    submit: vi.fn(),
    triggerToast: vi.fn(),
    errorToast: vi.fn(),
    loading: vi.fn(),
}))

vi.mock('@/services/submissionService', () => ({ default: { submit: h.submit } }))
vi.mock('@/composables/useToast', () => ({
    useToast: () => ({
        toasts: ref([]),
        triggerToast: h.triggerToast,
        loading: h.loading,
        error: h.errorToast,
        countdown: vi.fn(() => ({ id: 2, update: vi.fn(), dismiss: vi.fn() })),
    }),
}))
// Monaco needs a real browser: a textarea stands in for the editor.
vi.mock('@/components/common/CodeEditor.vue', async () => {
    const { defineComponent, h: render } = await import('vue')
    // __esModule: ProblemSubmit loads the editor through defineAsyncComponent, which unwraps `default` only from a module.
    return {
        __esModule: true,
        default: defineComponent({
            props: { modelValue: String },
            emits: ['update:modelValue', 'mount'],
            setup: (p, { emit }) => () =>
                render('textarea', {
                    'data-test': 'editor',
                    value: p.modelValue,
                    onInput: (e: Event) => emit('update:modelValue', (e.target as HTMLTextAreaElement).value),
                }),
        }),
    }
})

import ProblemSubmit from '../ProblemSubmit.vue'
import { Select } from '@/components/ui/select'
import { useAuthStore } from '@/stores/auth'

const cpp = { id: 'l1', name: 'C++17', identifier: 'cpp17' }
let wrapper: VueWrapper | undefined

async function mountSubmit(props: Record<string, unknown> = {}) {
    setActivePinia(createPinia())
    useAuthStore().isAuthenticated = true
    wrapper = mount(ProblemSubmit, {
        attachTo: document.body,
        props: { languages: [cpp], problemSlug: 'sum', ...props },
        global: { stubs: { LoginModal: true, ConfirmDialog: true } },
    })
    await flushPromises()
    return wrapper
}

async function typeCode(code: string) {
    await wrapper!.get('[data-test="editor"]').setValue(code)
}

const submitButton = () => wrapper!.findAll('button').find((b) => b.text().startsWith('Submit'))!

beforeEach(() => {
    h.loading.mockReturnValue({ id: 1, update: vi.fn(), dismiss: vi.fn() })
    h.submit.mockResolvedValue({ data: { data: { id: 's1', status: 6 } } })
})
afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    document.body.innerHTML = ''
    localStorage.clear()
    vi.clearAllMocks()
})

describe('ProblemSubmit', () => {
    it('submitSendsContestSlugWhenGiven', async () => {
        await mountSubmit({ contestSlug: 'spring-cup' })
        await typeCode('int main() {}')
        await submitButton().trigger('click')
        await flushPromises()
        expect(h.submit).toHaveBeenCalledWith({
            problemSlug: 'sum',
            languageIdentifier: 'cpp17',
            sourceCode: 'int main() {}',
            contestSlug: 'spring-cup',
        })
    })

    it('withoutAContestSlugTheRequestHasNone', async () => {
        await mountSubmit()
        await typeCode('int main() {}')
        await submitButton().trigger('click')
        await flushPromises()
        expect(h.submit).toHaveBeenCalledTimes(1)
        expect(h.submit.mock.calls[0]![0]).not.toHaveProperty('contestSlug')
    })

    it('theCodeStaysInTheEditorAfterASubmit', async () => {
        const w = await mountSubmit()
        await typeCode('int main() {}')
        await submitButton().trigger('click')
        await flushPromises()
        expect(w.emitted('success')).toHaveLength(1)
        // The next attempt is usually a small fix, so the editor is not cleared.
        expect((w.get('[data-test="editor"]').element as HTMLTextAreaElement).value).toBe('int main() {}')
    })

    it('theDraftComesBackInItsLanguage', async () => {
        const py = { id: 'l2', name: 'Python 3', identifier: 'py3' }
        localStorage.setItem('oj:draft:guest:sum', JSON.stringify({ languageIdentifier: 'py3', code: 'print(1)', savedAt: 1 }))
        const w = await mountSubmit({ languages: [cpp, py] })
        expect((w.get('[data-test="editor"]').element as HTMLTextAreaElement).value).toBe('print(1)')
        expect(w.text()).toContain('Python 3')
        expect(w.get('[data-test="draft-status"]').text()).toBe('Draft saved')
    })

    it('opensTheSelectedLanguagesStarterAndKeepsEachEditedDraft', async () => {
        const java = { id: 'l2', name: 'Java', identifier: 'java' }
        const c = { ...cpp, identifier: 'cpp' }
        const w = await mountSubmit({ languages: [c, java] })
        const code = () => w.get<HTMLTextAreaElement>('[data-test="editor"]').element.value
        const choose = async (language: typeof java) => {
            w.getComponent(Select).vm.$emit('update:modelValue', language)
            await w.vm.$nextTick()
        }

        expect(code()).toContain('int main()')
        expect(w.find('[data-test="draft-status"]').exists()).toBe(false)
        await typeCode('int main() { return 1; }')
        await choose(java)
        expect(code()).toContain('public static void main(String[] args)')
        expect(w.find('[data-test="draft-status"]').exists()).toBe(false)

        await typeCode('public class Main {}')
        await choose(c)
        expect(code()).toBe('int main() { return 1; }')
        await choose(java)
        expect(code()).toBe('public class Main {}')
    })

    it('loadsASubmissionInItsLanguageEvenWhenThatLanguageHasAStarter', async () => {
        const java = { id: 'l2', name: 'Java', identifier: 'java' }
        const w = await mountSubmit({ languages: [cpp, java] })
        const vm = w.vm as unknown as { loadCode: (code: string, identifier: string) => void }
        vm.loadCode('public class Main {}', 'java')
        await w.vm.$nextTick()
        expect(w.get<HTMLTextAreaElement>('[data-test="editor"]').element.value).toBe('public class Main {}')
        expect(w.text()).toContain('Java')
    })

    it('disabledReasonDisablesSubmitAndShowsTheText', async () => {
        const reason = 'This problem opens for practice when an admin makes it public.'
        const w = await mountSubmit({ disabledReason: reason })
        await typeCode('int main() {}')
        expect(w.text()).toContain(reason)
        expect(submitButton().attributes('disabled')).toBeDefined()
        // The shortcut does nothing either.
        ;(w.vm as unknown as { submit: () => void }).submit()
        await flushPromises()
        expect(h.submit).not.toHaveBeenCalled()
    })

    it('aContestThatStoppedRunningSaysSoAndAsksTheParentToReload', async () => {
        h.submit.mockRejectedValue({
            isAxiosError: true,
            response: { status: 400, headers: {}, data: { status: 400, message: 'Contest is not running' } },
        })
        const w = await mountSubmit({ contestSlug: 'spring-cup' })
        await typeCode('int main() {}')
        await submitButton().trigger('click')
        await flushPromises()
        expect(h.errorToast).toHaveBeenCalledWith('Contest is not running', {
            description: 'Your code is still in the editor. Submit again to practice.',
        })
        expect(w.emitted('contest-not-running')).toHaveLength(1)
        // The code stays, so a practice submit is one click away.
        expect((w.get('[data-test="editor"]').element as HTMLTextAreaElement).value).toBe('int main() {}')
    })

    it('theFocusButtonAsksThePaneAndNamesTheWayOut', async () => {
        const w = await mountSubmit()
        const button = w.get('[data-test="focus-toggle"]')
        expect(button.attributes('aria-label')).toBe('Focus mode')
        await button.trigger('click')
        expect(w.emitted('toggle-focus')).toHaveLength(1)

        await w.setProps({ focused: true })
        expect(w.get('[data-test="focus-toggle"]').attributes('aria-label')).toBe('Exit focus mode')
        expect(w.get('[data-test="focus-toggle"]').attributes('aria-pressed')).toBe('true')
    })
})
