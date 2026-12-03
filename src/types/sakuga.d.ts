interface SakugaSpring {
  x: number
  v: number
  to: number
  step(dt: number): number
}
interface SakugaFX {
  readonly calm: boolean
  readonly now: number
  Spring: new (x: number, stiffness: number, damping: number) => SakugaSpring
  later(ms: number, fn: () => void): void
  at(el: Element, x?: number, y?: number): { x: number; y: number; w: number; h: number }
  ticks(x: number, y: number, options?: Record<string, number>): void
  puff(x: number, y: number, options?: Record<string, number>): void
  kira(x: number, y: number, options?: Record<string, number>): void
  sfx(word: string, x: number, y: number, options?: Record<string, number>): void
}
interface Window { SakugaFX?: SakugaFX }
interface SakugaButtonElement extends HTMLElement { disabled: boolean; done(hold?: number): void }

interface SakugaInputElement extends HTMLElement { value: string; disabled: boolean; internals?: ElementInternals }

interface SakugaTabsElement extends HTMLElement { selected: number; value: string }
interface SakugaCheckboxElement extends HTMLElement { checked: boolean; disabled: boolean; internals?: ElementInternals }
interface SakugaProgressElement extends HTMLElement { set(value: number, instant?: boolean): void }
