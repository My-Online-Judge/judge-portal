// Native controls keep their form, Reka, focus and router contracts. Decorative motion
// uses the original Sakuga springs, canvas and shared clock; it never changes state.
const selector = '[data-slot="button"], [data-slot="switch"], [data-slot="checkbox"], [data-slot="tabs-trigger"], [data-sakuga="quiet"], [data-sakuga="impact"]'
type Motion = { spring: SakugaSpring; active: boolean; last: number }
const motions = new WeakMap<HTMLElement, Motion>()
let installed = false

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
