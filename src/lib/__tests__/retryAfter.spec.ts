import { describe, it, expect } from 'vitest'
import { formatWait, parseRetryAfter } from '@/lib/retryAfter'

describe('parseRetryAfter', () => {
    it('uses a positive integer as is', () => {
        expect(parseRetryAfter('7')).toBe(7)
        expect(parseRetryAfter(7)).toBe(7)
    })
    it('falls back for zero, negative, junk and missing values', () => {
        for (const v of ['0', '-3', 'abc', undefined, null, '']) expect(parseRetryAfter(v)).toBe(10)
        expect(parseRetryAfter('abc', 4)).toBe(4)
    })
    it('counts down to a future HTTP-date, rounded up', () => {
        const now = Date.parse('2026-10-20T10:00:00Z')
        const header = new Date(now + 7200).toUTCString()
        // toUTCString drops milliseconds: 7.2 s ahead becomes 7 s once truncated, so use an exact-second date.
        expect(parseRetryAfter(new Date(now + 7000).toUTCString(), 10, now)).toBe(7)
        expect(parseRetryAfter(header, 10, now - 200)).toBe(8)
    })
    it('falls back for an HTTP-date in the past', () => {
        const now = Date.parse('2026-10-20T10:00:00Z')
        expect(parseRetryAfter(new Date(now - 5000).toUTCString(), 10, now)).toBe(10)
    })
})

describe('formatWait', () => {
    it('rounds minutes up and keeps short waits in seconds', () => {
        expect(formatWait(1)).toBe('1 second')
        expect(formatWait(59)).toBe('59 seconds')
        expect(formatWait(60)).toBe('1 minute')
        expect(formatWait(241)).toBe('5 minutes')
        expect(formatWait(3600)).toBe('60 minutes')
    })
})
