import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const css = readFileSync(resolve(__dirname, '../main.css'), 'utf8')

/** Parse `--name: value;` declarations of the first block opened by `selector`. */
function parseBlock(selector: RegExp): Map<string, string> {
  const m = selector.exec(css)
  if (!m) throw new Error(`block not found: ${selector}`)
  const start = css.indexOf('{', m.index) + 1
  const end = css.indexOf('}', start)
  const map = new Map<string, string>()
  const body = css.slice(start, end).replace(/\/\*[\s\S]*?\*\//g, '')
  for (const decl of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    map.set(decl[1]!, decl[2]!.trim())
  }
  return map
}

const root = parseBlock(/^:root\s*\{/m)
const dark = parseBlock(/^:root\[data-theme="dark"\]\s*\{/m)

describe('design tokens', () => {
  it('rootTokensMatchSpec', () => {
    expect(root.get('--primary')).toBe('#312e62')
    expect(root.get('--muted-foreground')).toBe('#6a6884')
    expect(root.get('--card')).toBe('#FFFFFF')
    expect(root.get('--link')).toBe('#2563EB')
    expect(root.get('--v-ac')).toBe('#10B981')
    expect(root.get('--v-wa-ink')).toBe('#b91c1c')
    expect(root.get('--input')).toBe('#94a3b8')
  })

  it('darkTokensMatchSpec', () => {
    expect(dark.get('--primary')).toBe('#c5d1ed')
    expect(dark.get('--link')).toBe('#a9c1ff')
    expect(dark.get('--v-tle')).toBe('#fbbf24')
    expect(dark.get('--chip-mix')).toBe('20%')
  })

  it('everyColorTokenHasADarkValue', () => {
    const missing = [...root.entries()]
      .filter(([k, v]) => k !== '--radius' && !k.startsWith('--font-') && !v.startsWith('var('))
      .map(([k]) => k)
      .filter((k) => !dark.has(k))
    expect(missing).toEqual([])
  })

  it('usesTheWorkspaceReferenceCanvasAndSolidPaper', () => {
    expect(root.get('--background')).toBe('#FFFFFF')
    expect(root.get('--card')).toBe('#FFFFFF')
    expect(root.get('--primary-soft')).toBe('#f5f5f5')
    expect(root.get('--accent')).toBe('#f5f5f5')
    expect(root.get('--sakura')).toBe('#f472b6')
    expect(root.get('--ink-outline')).toBe('#363359')
    expect(root.get('--ink-shadow')).toBe('#b8b3ff')
    expect(root.get('--shadow-sm')).toBe('0 3px 0 var(--ink-shadow)')
    expect(css).not.toMatch(/(?:linear|radial|conic)-gradient\s*\(/)
  })
})
