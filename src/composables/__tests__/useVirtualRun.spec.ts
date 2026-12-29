import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref, shallowRef } from 'vue'
import { useVirtualRun } from '../useVirtualRun'
import type { VirtualRun } from '@/types/contest'

const NOW = Date.parse('2026-10-24T10:00:00Z')
const DAY = 86_400_000
const until = (ms: number): VirtualRun => ({ startedAt: new Date(NOW - 1_000).toISOString(), endsAt: new Date(NOW + ms).toISOString() })

describe('useVirtualRun', () => {
    const scope = effectScope()
    beforeEach(() => vi.useFakeTimers({ now: NOW }))
    afterEach(() => vi.useRealTimers())

    it('runsUntilItsEndByTheServersClock', () => {
        const run = shallowRef<VirtualRun | null>(null)
        const offset = ref(0)
        const running = scope.run(() => useVirtualRun(() => run.value, offset))!
        expect(running.value).toBe(false)

        run.value = until(60_000)
        expect(running.value).toBe(true)
        offset.value = 30_000 // the server is ahead
        vi.advanceTimersByTime(29_999)
        expect(running.value).toBe(true)
        vi.advanceTimersByTime(1)
        expect(running.value).toBe(false)

        run.value = until(120_000)
        expect(running.value).toBe(true)
        run.value = null
        expect(running.value).toBe(false)
    })

    it('aRunLongerThanATimerCanWaitKeepsGoing', () => {
        const running = scope.run(() => useVirtualRun(() => until(40 * DAY), ref(0)))!
        vi.advanceTimersByTime(39 * DAY)
        expect(running.value).toBe(true)
        vi.advanceTimersByTime(DAY)
        expect(running.value).toBe(false)
    })
})
