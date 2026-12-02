// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import RichContent from '../RichContent.vue'

describe('RichContent', () => {
    it('routes ordinary in-app links and leaves modified clicks and other URLs to the browser', async () => {
        const page = { render: () => null }
        const router = createRouter({
            history: createMemoryHistory('/portal'),
            routes: [
                { path: '/problems', component: page },
                { path: '/problems/:slug', component: page },
            ],
        })
        await router.push('/problems')
        const wrapper = mount(RichContent, {
            props: {
                html: '<a href="/portal/problems/sum?tab=statement"><b>Sum</b></a>' +
                    '<a href="https://example.com/">External</a>' +
                    '<a href="/portal/files/example.pdf">Example</a>',
            },
            global: { plugins: [router] },
        })

        const click = async (selector: string, options: MouseEventInit = {}) => {
            const element = wrapper.get(selector).element
            const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...options })
            // Observe whether the component handled the link, then suppress jsdom's native navigation.
            let handled = false
            wrapper.element.addEventListener('click', (e) => {
                handled = e.defaultPrevented
                e.preventDefault()
            }, { once: true })
            element.dispatchEvent(event)
            await flushPromises()
            return handled
        }

        const internal = 'a[href="/portal/problems/sum?tab=statement"] b'
        expect(await click(internal, { ctrlKey: true })).toBe(false)
        expect(await click('a[href="https://example.com/"]')).toBe(false)
        expect(await click('a[href="/portal/files/example.pdf"]')).toBe(false)
        expect(router.currentRoute.value.fullPath).toBe('/problems')

        expect(await click(internal)).toBe(true)
        expect(router.currentRoute.value.fullPath).toBe('/problems/sum?tab=statement')
        wrapper.unmount()
    })

    it('htmlIsSanitisedBeforeMath', () => {
        const w = mount(RichContent, { props: { html: '<img src=x onerror=alert(1)> $y$' } })
        expect(w.html()).not.toContain('onerror')
        expect(w.find('.katex').exists()).toBe(true)
    })

    it('statementMathHasBothRenderings', () => {
        const w = mount(RichContent, { props: { html: '<p>Given $1 \\le n$</p>' } })
        // The visual rendering is hidden from screen readers, which read the MathML instead.
        expect(w.find('.katex-html[aria-hidden="true"]').exists()).toBe(true)
        expect(w.find('.katex-mathml math').exists()).toBe(true)
        expect(w.find('.katex-mathml annotation[encoding="application/x-tex"]').text()).toBe('1 \\le n')
    })

    it('statementImagesSendNoReferrer', () => {
        // With and without math: the second sanitising pass (formulas present) must not lose the policy.
        for (const html of ['<p><img src="https://example.com/p.gif"></p>', '<p><img src="https://example.com/p.gif"> $x$</p>']) {
            const img = mount(RichContent, { props: { html } }).find('img')
            expect(img.exists(), html).toBe(true)
            expect(img.attributes('referrerpolicy'), html).toBe('no-referrer')
        }
    })

    it('rendersNothingForEmpty', () => {
        expect(mount(RichContent, { props: { html: null } }).text()).toBe('')
    })
})
