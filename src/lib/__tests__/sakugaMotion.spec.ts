// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { installSakugaMotion, reactToPick } from '../sakugaMotion'

installSakugaMotion()
afterEach(() => { document.body.innerHTML = ''; delete window.SakugaFX })

function setup({ calm = false, disabled = false } = {}) {
  const button = document.createElement('button')
  button.dataset.slot = 'button'
  button.disabled = disabled
  const icon = document.createElement('span')
  button.append(icon)
  document.body.append(button)
  const timers: (() => void)[] = []
  class Spring {
    x = 1; v = 0; to = 1
    step() { this.x = this.to; this.v = 0; return this.x }
  }
  const fx = {
    calm, now: 0, Spring,
    later: (_ms: number, fn: () => void) => timers.push(fn),
    at: () => ({ x: 100, y: 100, w: 80, h: 40 }),
    ticks: vi.fn(), puff: vi.fn(), sfx: vi.fn(), kira: vi.fn(),
  }
  window.SakugaFX = fx
  const advance = () => { for (const fn of timers.splice(0)) fn() }
  return { button, icon, fx, timers, advance }
}

describe('Sakuga decoration on native controls', () => {
  it('a keyboard click keeps the native action and plays one reaction', () => {
    const { button, fx, advance } = setup()
    const action = vi.fn()
    button.addEventListener('click', action)
    button.click()
    advance()
    expect(action).toHaveBeenCalledTimes(1)
    expect(fx.ticks).toHaveBeenCalledTimes(1)
    expect(button.style.transform).toBe('')
  })

  it('a click on an icon resolves the enclosing control without consuming the event', () => {
    const { button, icon, fx } = setup()
    const action = vi.fn()
    button.addEventListener('click', action)
    icon.click()
    expect(action).toHaveBeenCalledTimes(1)
    expect(fx.ticks).toHaveBeenCalledTimes(1)
  })

  it('reduced motion changes state without drawing or scheduling springs', () => {
    const { button, fx, timers } = setup({ calm: true })
    button.addEventListener('click', () => button.setAttribute('aria-pressed', 'true'))
    button.click()
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(fx.ticks).not.toHaveBeenCalled()
    expect(timers).toHaveLength(0)
  })

  it('disabled and aria-disabled controls never announce an impact', () => {
    const { button, fx } = setup({ disabled: true })
    button.click()
    button.disabled = false
    button.setAttribute('aria-disabled', 'true')
    button.click()
    expect(fx.ticks).not.toHaveBeenCalled()
  })

  it('pointer cancellation restores a pressed control', () => {
    const { button, advance } = setup()
    button.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }))
    advance()
    expect(button.style.transform).not.toBe('')
    document.dispatchEvent(new Event('pointercancel'))
    advance()
    expect(button.style.transform).toBe('')
  })

  it('unmounting a moving control stops its scheduled work', () => {
    const { button, timers, advance } = setup()
    button.click()
    button.remove()
    advance()
    expect(button.style.transform).toBe('')
    expect(timers).toHaveLength(0)
  })
})

function control(tag: 'button' | 'textarea', slot: string) {
  const el = document.createElement(tag)
  el.dataset.slot = slot
  document.body.append(el)
  return el
}

describe('Sakuga decoration on select, menu and textarea', () => {
  it('a pick reacts once on the select trigger used last', () => {
    const { fx } = setup()
    control('button', 'select-trigger').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    reactToPick()
    expect(fx.sfx).toHaveBeenCalledTimes(1)
    expect(fx.kira).toHaveBeenCalledTimes(1)
  })

  it('a pick draws nothing under reduced motion or after its trigger is gone', () => {
    const { fx } = setup({ calm: true })
    const trigger = control('button', 'select-trigger')
    trigger.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    reactToPick()
    fx.calm = false
    trigger.remove()
    reactToPick()
    expect(fx.sfx).not.toHaveBeenCalled()
  })

  it('a destructive menu item only gets ticks, never a sound word', () => {
    const { fx } = setup()
    const item = control('button', 'dropdown-menu-item')
    item.dataset.variant = 'destructive'
    item.click()
    expect(fx.ticks).toHaveBeenCalledTimes(1)
    expect(fx.sfx).not.toHaveBeenCalled()
  })

  it('a textarea ticks on focus and throttles its typing puffs', () => {
    const { fx } = setup()
    const field = control('textarea', 'textarea') as HTMLTextAreaElement
    field.focus()
    fx.now = 10
    field.dispatchEvent(new Event('input', { bubbles: true }))
    field.dispatchEvent(new Event('input', { bubbles: true }))
    expect(fx.ticks).toHaveBeenCalledTimes(1)
    expect(fx.puff).toHaveBeenCalledTimes(1)
  })

  it('a read-only textarea stays quiet', () => {
    const { fx } = setup()
    const field = control('textarea', 'textarea') as HTMLTextAreaElement
    field.readOnly = true
    field.focus()
    expect(fx.ticks).not.toHaveBeenCalled()
  })
})
