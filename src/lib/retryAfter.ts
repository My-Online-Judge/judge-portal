/**
 * Seconds to wait from a `Retry-After` header: a positive integer is used as is, an HTTP-date in
 * the future counts down to that date, anything else gives `fallback`.
 */
export function parseRetryAfter(header: unknown, fallback = 10, now = Date.now()): number {
    const raw = typeof header === 'number' ? String(header) : header
    if (typeof raw !== 'string') return fallback
    const text = raw.trim()
    if (/^\d+$/.test(text)) {
        const n = Number(text)
        return n > 0 ? n : fallback
    }
    const at = Date.parse(text)
    if (Number.isFinite(at) && at > now) return Math.ceil((at - now) / 1000)
    return fallback
}

/** "4 minutes", "1 minute", "30 seconds": minutes are rounded up, so waiting that long is always enough. */
export function formatWait(seconds: number): string {
    const [n, unit] = seconds < 60 ? [seconds, 'second'] : [Math.ceil(seconds / 60), 'minute']
    return `${n} ${unit}${n === 1 ? '' : 's'}`
}
