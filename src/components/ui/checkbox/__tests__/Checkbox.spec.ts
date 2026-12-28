// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { Checkbox } from '@/components/ui/checkbox'

// jsdom has no attachInternals, so this mounts the native fallback.
it('shows unchecked and reports true on click when the Sakuga control is unavailable', async () => {
  const update = vi.fn()
  const box = mount(Checkbox, { props: { modelValue: false, 'onUpdate:modelValue': update } }).get('button')
  expect(box.attributes('aria-checked')).toBe('false')
  await box.trigger('click')
  await nextTick()
  expect(update.mock.calls).toEqual([[true]])
  expect(box.attributes('aria-checked')).toBe('true')
})
