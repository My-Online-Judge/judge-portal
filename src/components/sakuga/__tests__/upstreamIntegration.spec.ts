// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref, nextTick } from 'vue'
import { createPinia } from 'pinia'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Switch } from '@/components/ui/switch'
import { Progress } from '@/components/ui/progress'
import SearchBar from '@/components/problem/SearchBar.vue'
import Header from '@/components/layout/Header.vue'
import { useLoginPrompt } from '@/composables/useLoginPrompt'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

vi.mock('@/services/authService', () => ({ default: { getMe: vi.fn().mockResolvedValue({ data: { data: null } }) } }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

// Execute the actual standalone vendor files. Canvas and ElementInternals are
// platform substitutes here; these checks validate DOM/data wiring, not rendering.
const formValues = new WeakMap<HTMLElement, unknown>()
let wrapper: VueWrapper | undefined
let canvas: ReturnType<typeof vi.spyOn>
let internals: ReturnType<typeof vi.spyOn>
beforeAll(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  vi.stubGlobal('requestAnimationFrame', () => 0)
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('Path2D', class { moveTo() {} lineTo() {} arc() {} closePath() {} quadraticCurveTo() {} })
  const context = new Proxy({ measureText: (text: string) => ({ width: text.length * 8 }) }, { get: (target, key) => key in target ? target[key as keyof typeof target] : () => {} })
  canvas = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as any)
  internals = vi.spyOn(HTMLElement.prototype, 'attachInternals').mockImplementation(function (this: HTMLElement) {
    return { setFormValue: (value: unknown) => formValues.set(this, value), setValidity: vi.fn() } as any
  })
  for (const name of ['button', 'input', 'tabs', 'checkbox', 'toggle', 'progress']) {
    window.eval(readFileSync(resolve(__dirname, `../../../../public/sakuga-vfx/${name}.js`), 'utf8'))
  }
})
afterEach(() => { wrapper?.unmount(); wrapper = undefined; document.body.innerHTML = ''; useLoginPrompt().open.value = false })
afterAll(() => { canvas.mockRestore(); internals.mockRestore(); vi.unstubAllGlobals() })

const textField = () => document.querySelector('sakuga-input')!.shadowRoot!.querySelector('input')!
function type(value: string, composing = false) {
  const field = textField(); field.value = value
  field.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, isComposing: composing }))
}

describe('actual upstream Sakuga controls', () => {
  it('opens the login dialog from the real primary Sakuga button in the header', async () => {
    wrapper = mount(Header, { attachTo: document.body, global: { plugins: [createPinia()], stubs: {
      RouterLink: { template: '<a><slot /></a>' }, MobileNav: true, ThemeMenu: true, LoginModal: true,
    } } })
    await flushPromises()
    const host = document.querySelector('header sakuga-button')!
    const button = host.shadowRoot!.querySelector('button')!
    const impact = vi.spyOn(host as any, 'impact')
    expect(host.textContent).toContain('Log in')
    expect(button.classList.contains('alt')).toBe(false)
    expect(useLoginPrompt().open.value).toBe(false)
    host.click()
    await flushPromises()
    expect(useLoginPrompt().open.value).toBe(true)
    expect(impact).toHaveBeenCalledTimes(1)
  })

  it('filters All/Easy/Medium/Hard through real Sakuga tabs and keeps their landing reaction', async () => {
    const difficulty = ref('all')
    const changed = vi.fn((value: string) => { difficulty.value = value })
    wrapper = mount(defineComponent(() => () => h(SearchBar, { difficulty: difficulty.value, 'onUpdate:difficulty': changed })), { attachTo: document.body })
    await flushPromises()
    const host = document.querySelector('sakuga-tabs') as SakugaTabsElement & { pending: boolean }
    const tabs = host.shadowRoot!.querySelectorAll<HTMLButtonElement>('[role=tab]')
    expect([...tabs].map((tab) => tab.textContent)).toEqual(['All', 'Easy', 'Medium', 'Hard'])
    expect(tabs[0]!.getAttribute('aria-selected')).toBe('true')
    tabs[1]!.click()
    await flushPromises()
    expect(changed).toHaveBeenLastCalledWith('easy')
    expect(difficulty.value).toBe('easy')
    expect(host.selected).toBe(1)
    expect(host.pending).toBe(true)
    // Arrow navigation is handled by the actual upstream tabs, including focus.
    tabs[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await flushPromises()
    expect(changed).toHaveBeenLastCalledWith('medium')
    expect(host.shadowRoot!.activeElement).toBe(tabs[2])
    tabs[3]!.click()
    await flushPromises()
    expect(changed).toHaveBeenLastCalledWith('hard')
    tabs[0]!.click()
    await flushPromises()
    expect(changed).toHaveBeenLastCalledWith('all')
    // External filters / clear-all update the selected tab without emitting a query.
    const calls = changed.mock.calls.length
    difficulty.value = 'medium'
    await flushPromises()
    expect(host.selected).toBe(2)
    difficulty.value = 'all'
    await flushPromises()
    expect(host.selected).toBe(0)
    expect(changed).toHaveBeenCalledTimes(calls)
  })

  it('renders the upstream input, keeps a label, controlled values and form data', async () => {
    const value = ref('initial')
    wrapper = mount(defineComponent(() => () => h('form', [h('label', { for: 'query' }, 'Find a problem'), h(Input, { id: 'query', name: 'query', type: 'search', modelValue: value.value, 'onUpdate:modelValue': (next) => value.value = String(next) })])), { attachTo: document.body })
    await flushPromises()
    const host = document.querySelector('sakuga-input')!
    expect(textField().value).toBe('initial')
    expect(textField().getAttribute('aria-label')).toBe('Find a problem')
    type('đồ thị')
    await flushPromises()
    expect(value.value).toBe('đồ thị')
    expect(formValues.get(host)).toBe('đồ thị')
    value.value = ''
    await flushPromises()
    expect(textField().value).toBe('')
    expect(formValues.get(host)).toBe('')
  })

  it('commits Vietnamese IME text after composition, without partial queries', async () => {
    const value = ref(''), changed = vi.fn((next) => { value.value = String(next) })
    wrapper = mount(defineComponent(() => () => h(Input, { modelValue: value.value, 'onUpdate:modelValue': changed })), { attachTo: document.body })
    await flushPromises()
    textField().dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, composed: true }))
    type('tie', true)
    await flushPromises()
    expect(changed).not.toHaveBeenCalled()
    textField().value = 'tiếng Việt'
    textField().dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, composed: true }))
    await flushPromises()
    expect(changed).toHaveBeenCalledTimes(1)
    expect(value.value).toBe('tiếng Việt')
  })

  it('debounces the real Sakuga search and exposes keyboard focus', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      wrapper = mount(SearchBar, { attachTo: document.body })
      await flushPromises()
      type('d'); await nextTick()
      type('đồ thị'); await nextTick()
      await vi.advanceTimersByTimeAsync(249)
      expect(wrapper.emitted('update:search')).toBeUndefined()
      await vi.advanceTimersByTimeAsync(1)
      expect(wrapper.emitted('update:search')).toEqual([['đồ thị']])
      // The parent accepts the emitted query before clearing its filter.
      await wrapper.setProps({ search: 'đồ thị' })
      ;(wrapper.vm as any).focus()
      expect(document.querySelector('sakuga-input')!.shadowRoot!.activeElement).toBe(textField())
      await wrapper.setProps({ search: '' })
      await flushPromises()
      expect(textField().value).toBe('')
    } finally { vi.useRealTimers() }
  })

  it('uses the upstream native button and submits a form exactly once', async () => {
    const submitted = vi.fn((event: Event) => event.preventDefault())
    const clicked = vi.fn()
    const disabled = ref(false)
    wrapper = mount(defineComponent(() => () => h('form', { onSubmit: submitted }, [h(Button, { type: 'submit', disabled: disabled.value, onClick: clicked }, () => 'Save')])), { attachTo: document.body })
    await flushPromises()
    const host = document.querySelector('sakuga-button')!
    const button = host.shadowRoot!.querySelector('button')!
    button.click()
    expect(submitted).toHaveBeenCalledTimes(1)
    expect(clicked).toHaveBeenCalledTimes(1)
    host.click()
    expect(submitted).toHaveBeenCalledTimes(2)
    expect(clicked).toHaveBeenCalledTimes(2)
    disabled.value = true
    await flushPromises()
    button.click()
    host.click()
    expect(submitted).toHaveBeenCalledTimes(2)
    expect(clicked).toHaveBeenCalledTimes(2)
  })

  it('only calls upstream done when the action reports success', async () => {
    wrapper = mount(Button, { slots: { default: 'Save' }, attachTo: document.body })
    await flushPromises()
    const host = document.querySelector('sakuga-button') as any
    const done = vi.spyOn(host, 'done')
    host.shadowRoot.querySelector('button').click()
    expect(done).not.toHaveBeenCalled()
    ;(wrapper.vm as any).done()
    expect(done).toHaveBeenCalledTimes(1)
  })

  it('moves real Sakuga tabs while retaining force-mounted panel state', async () => {
    const selected = ref('one')
    wrapper = mount(defineComponent(() => () => h(Tabs, { modelValue: selected.value, 'onUpdate:modelValue': (next) => selected.value = String(next) }, () => [
      h(TabsList, {}, () => [h(TabsTrigger, { value: 'one' }, () => 'One'), h(TabsTrigger, { value: 'two' }, () => 'Two')]),
      h(TabsContent, { value: 'one', forceMount: true }, () => h('input', { id: 'draft', value: 'saved code' })),
      h(TabsContent, { value: 'two', forceMount: true }, () => 'Second panel'),
    ])), { attachTo: document.body })
    await flushPromises()
    const draft = document.getElementById('draft')
    const host = document.querySelector('sakuga-tabs')!
    host.shadowRoot!.querySelectorAll<HTMLButtonElement>('[role=tab]')[1]!.click()
    await flushPromises()
    expect(selected.value).toBe('two')
    expect(document.getElementById('draft')).toBe(draft)
    selected.value = 'one'
    await flushPromises()
    expect((host as any).selected).toBe(0)
  })

  it('keeps indeterminate checkbox semantics and publishes a real change', async () => {
    const value = ref<boolean | 'indeterminate'>('indeterminate')
    wrapper = mount(defineComponent(() => () => h(Checkbox, { name: 'permission', value: 'edit', modelValue: value.value, 'aria-label': 'Permission', 'onUpdate:modelValue': (next) => value.value = next })), { attachTo: document.body })
    await flushPromises()
    const host = document.querySelector('sakuga-checkbox')!
    const field = host.shadowRoot!.querySelector('input')!
    expect(field.indeterminate).toBe(true)
    expect(field.getAttribute('aria-label')).toBe('Permission')
    field.click()
    await flushPromises()
    expect(value.value).toBe(true)
    expect(formValues.get(host)).toBe('edit')
    // Browser label activation targets the labelable host, outside its shadow input.
    host.click()
    await flushPromises()
    expect(value.value).toBe(false)
  })

  it('uses the painted toggle and keeps controlled state, label, disabled and form value', async () => {
    const checked = ref(false), disabled = ref(false)
    wrapper = mount(defineComponent(() => () => h(Switch, { name: 'wrap', value: 'enabled', modelValue: checked.value, disabled: disabled.value, 'aria-label': 'Wrap code', 'onUpdate:modelValue': (next) => checked.value = next })), { attachTo: document.body })
    await flushPromises()
    const host = document.querySelector('sakuga-toggle')!
    const button = host.shadowRoot!.querySelector('button')!
    expect(button.getAttribute('aria-label')).toBe('Wrap code')
    button.click()
    await flushPromises()
    expect(checked.value).toBe(true)
    expect(formValues.get(host)).toBe('enabled')
    host.click()
    await flushPromises()
    expect(checked.value).toBe(false)
    checked.value = false
    disabled.value = true
    await flushPromises()
    expect(button.getAttribute('aria-checked')).toBe('false')
    button.click()
    expect(checked.value).toBe(false)
    expect(formValues.get(host)).toBe(null)
  })

  it('puts the painted toggle back when the parent does not accept the change', async () => {
    const asked = vi.fn()
    wrapper = mount(defineComponent(() => () => h(Switch, { modelValue: false, 'aria-label': 'Sample', 'onUpdate:modelValue': asked })), { attachTo: document.body })
    await flushPromises()
    const button = document.querySelector('sakuga-toggle')!.shadowRoot!.querySelector('button')!
    for (let i = 0; i < 2; i++) {
      button.click()
      await flushPromises()
      expect(button.getAttribute('aria-checked')).toBe('false')
    }
    expect(asked.mock.calls).toEqual([[true], [true]])
  })

  it('reports determinate progress through the real upstream progress element', async () => {
    wrapper = mount(Progress, { props: { modelValue: 25, max: 50 }, attrs: { 'aria-label': 'Importing' }, attachTo: document.body })
    await flushPromises()
    const host = document.querySelector('sakuga-progress')!
    const bar = host.shadowRoot!.querySelector('[role=progressbar]')!
    ;(window.SakugaFX as any).advance(0.016)
    expect(bar.getAttribute('aria-valuenow')).toBe('50')
    await wrapper.setProps({ modelValue: 50 })
    await flushPromises()
    ;(window.SakugaFX as any).advance(0.016)
    expect(bar.getAttribute('aria-valuenow')).toBe('100')
  })
})
