import { expect, it } from 'vitest'
import { isAdminPath } from '../adminPath'

it.each([['/admin', true], ['/admin/users', true], ['/administrator', false], ['/problems', false]])('isAdminPath(%s) is %s', (path, expected) => {
    expect(isAdminPath(path)).toBe(expected)
})
