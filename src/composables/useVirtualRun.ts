import { onScopeDispose, ref, watch, type Ref } from 'vue'
import type { VirtualRun } from '@/types/contest'

/** The longest wait a browser timer takes; a longer one would fire at once. */
const MAX_TIMEOUT_MS = 2 ** 31 - 1

/** Whether the viewer's virtual contest is going on, by the server's clock. Turns false by itself when it ends. */
export function useVirtualRun(run: () => VirtualRun | null | undefined, offsetMs: Ref<number>): Readonly<Ref<boolean>> {
    const running = ref(false)
    let timer: ReturnType<typeof setTimeout> | undefined
    const check = () => {
        clearTimeout(timer)
        const endsAt = run()?.endsAt
        const left = endsAt ? Date.parse(endsAt) - (Date.now() + offsetMs.value) : 0
        running.value = left > 0
        if (left > 0) timer = setTimeout(check, Math.min(left, MAX_TIMEOUT_MS))
    }
    // At once: what a page does right after a read already goes by the answer.
    watch([run, offsetMs], check, { immediate: true, flush: 'sync' })
    onScopeDispose(() => clearTimeout(timer))
    return running
}
