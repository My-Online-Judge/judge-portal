// Native controls keep their form, Reka, focus and router contracts. Decorative motion
// uses the original Sakuga springs, canvas and shared clock; it never changes state.
const selector = ['button', 'switch', 'checkbox', 'tabs-trigger', 'select-trigger', 'dropdown-menu-item', 'dropdown-menu-checkbox-item', 'dropdown-menu-radio-item', 'pagination-item', 'pagination-first', 'pagination-previous', 'pagination-next', 'pagination-last']
  .map((slot) => `[data-slot="${slot}"]`).concat('[data-sakuga="quiet"]', '[data-sakuga="impact"]').join(', ')
type Motion = { spring: SakugaSpring; active: boolean; last: number }
const motions = new WeakMap<HTMLElement, Motion>()
let installed = false
let usedSelect: HTMLElement | undefined
let pickReaction: ((el: HTMLElement) => void) | undefined

// Reka reports a pick without an element, so the reaction lands on the select trigger used last.
export function reactToPick() {
  if (usedSelect?.isConnected) pickReaction?.(usedSelect)
}

export function installSakugaMotion() {
  if (installed) return
  installed = true
  let held: HTMLElement | undefined
  const target = (event: Event) => {
    // A shadow button already has its upstream reaction. Never decorate it twice.
    if (event.composedPath().some((node) => node instanceof HTMLElement && node.localName.startsWith('sakuga-'))) return
    const node = event.target instanceof Element ? event.target.closest<HTMLElement>(selector) : null
    if (!node || node.matches(':disabled, [disabled], [aria-disabled="true"], [data-disabled]')) return
    return node
  }
  const move = (el: HTMLElement, to: number, kick = false) => {
    const fx = window.SakugaFX
    if (!fx || fx.calm) return
    let motion = motions.get(el)
    if (!motion) {
      motion = { spring: new fx.Spring(1, 520, 19), active: false, last: fx.now }
      motions.set(el, motion)
    }
    motion.spring.to = to
    if (kick) { motion.spring.x = 0.88; motion.spring.v = 2 }
    if (motion.active) return
    motion.active = true
    motion.last = fx.now
    const frame = () => {
      if (!el.isConnected || fx.calm) { el.style.removeProperty('transform'); motion.active = false; return }
      const dt = Math.min(0.034, Math.max(0.001, fx.now - motion.last))
      motion.last = fx.now
      const y = motion.spring.step(dt)
      // Reciprocal x maintains volume while the spring squashes and overshoots.
      el.style.transform = `scale(${1 / y}, ${y})`
      if (Math.abs(y - motion.spring.to) < 0.001 && Math.abs(motion.spring.v) < 0.01) {
        motion.active = false
        if (motion.spring.to === 1) el.style.removeProperty('transform')
      } else fx.later(16, frame)
    }
    fx.later(0, frame)
  }
  const release = () => { if (held) { move(held, 1); held = undefined } }
  pickReaction = (el) => {
    const fx = window.SakugaFX
    if (!fx || fx.calm) return
    move(el, 1, true)
    const c = fx.at(el, 1, 0.5), b = fx.at(el, 0.5, 1)
    fx.ticks(c.x + 2, c.y - c.h / 2 - 2, { n: 3, r: 5, len: 15, dir: -0.9, life: 0.45 })
    fx.puff(b.x - b.w / 2 + 10, b.y + 6, { n: 3, size: 7, vx: -30, life: 0.5 })
    fx.puff(b.x + b.w / 2 - 6, b.y + 6, { n: 3, size: 7, vx: 30, life: 0.5 })
    fx.kira(c.x + 12, c.y - 14, { r: 8 })
    fx.sfx('kachi', Math.min(c.x + 40, window.scrollX + window.innerWidth - 34), Math.max(window.scrollY + 24, c.y - 28), { size: 32 })
  }
  const rememberSelect = (event: Event) => {
    const el = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-slot="select-trigger"]') : null
    if (el) usedSelect = el
  }
  document.addEventListener('pointerdown', rememberSelect, true)
  document.addEventListener('keydown', rememberSelect, true)
  const textarea = (event: Event) => {
    const el = event.target
    return el instanceof HTMLTextAreaElement && el.dataset.slot === 'textarea' && !el.disabled && !el.readOnly ? el : undefined
  }
  document.addEventListener('focusin', (event) => {
    const el = textarea(event), fx = window.SakugaFX
    if (!el || !fx || fx.calm) return
    const c = fx.at(el, 1, 0)
    fx.ticks(c.x - 4, c.y - 3, { n: 3, r: 5, len: 15, dir: -1.05, life: 0.45 })
  })
  let puffedAt = -1
  document.addEventListener('input', (event) => {
    const el = textarea(event), fx = window.SakugaFX
    if (!el || !fx || fx.calm || fx.now - puffedAt < 0.12) return
    puffedAt = fx.now
    const c = fx.at(el, 1, 1)
    fx.puff(c.x - 18, c.y - 4, { n: 2, size: 6, vx: 14, life: 0.4 })
  })
  document.addEventListener('pointerdown', (event) => {
    const el = target(event)
    if (!el || event.button !== 0) return
    release(); held = el; move(el, 0.9)
  }, true)
  document.addEventListener('pointerup', release, true)
  document.addEventListener('pointercancel', release, true)
  window.addEventListener('blur', release)
  document.addEventListener('click', (event) => {
    const el = target(event), fx = window.SakugaFX
    if (!el || !fx || fx.calm) return
    move(el, 1, true)
    const c = fx.at(el, 1, 0.25)
    fx.ticks(c.x + 3, c.y - 3, { n: 3, r: 4, len: 11, dir: -0.8, life: 0.3 })
    if (el.dataset.sakuga === 'impact') {
      fx.puff(c.x - c.w, c.y + c.h, { size: 7, n: 3, vx: -15, life: 0.45 })
      fx.sfx('don', c.x - c.w / 2, Math.max(window.scrollY + 32, c.y - 34), { size: 60, life: 0.55 })
    }
  }, true)
}
