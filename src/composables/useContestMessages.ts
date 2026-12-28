import { onBeforeUnmount, onMounted, ref, shallowRef, watch, type Ref } from 'vue'
import { isAxiosError } from 'axios'
import { ensureFreshSession } from '@/api/refreshSession'
import { useToast, type ToastAction } from '@/composables/useToast'
import contestService from '@/services/contestService'
import type { ContestMessages } from '@/types/contest'

export const MESSAGES_POLL_MS = 30_000

/**
 * A contest's announcements and questions, read again every 30 s while `live` and the tab is visible. What arrives
 * between two reads shows as a toast: an announcement, an answer, or for a contest manager a new question. The first
 * read, and `refresh` after the viewer's own action, only take note. `slug` is empty while there is nothing to read.
 */
export function useContestMessages(opts: {
    slug: Ref<string>
    live: Ref<boolean>
    canManage: Ref<boolean>
    action?: () => ToastAction
}) {
    const { info } = useToast()
    const messages = shallowRef<ContestMessages | null>(null)
    const error = ref(false)

    let seen = new Set<string>()
    let timer: ReturnType<typeof setTimeout> | null = null
    let inFlight: AbortController | null = null

    /** What a viewer is told about, by a key that changes when an answer does. */
    const newsOf = (m: ContestMessages) => [
        ...m.announcements.map((a) => ({ key: `a:${a.id}`, title: 'New announcement', text: a.body })),
        ...m.questions.flatMap((q) => {
            if (opts.canManage.value) return [{ key: `q:${q.id}`, title: 'New question', text: q.body }]
            return q.answer === null
                ? []
                : [{ key: `q:${q.id}:${q.answeredAt}`, title: q.mine ? 'Your question was answered' : 'New answer', text: q.answer }]
        }),
    ]

    const stop = () => {
        if (timer !== null) clearTimeout(timer)
        timer = null
        inFlight?.abort()
        inFlight = null
    }

    const load = async (quiet: boolean): Promise<void> => {
        stop()
        const slug = opts.slug.value
        if (!slug) return
        const ctl = new AbortController()
        inFlight = ctl
        try {
            // Public: a lapsed session would read as anonymous and lose the viewer's own questions.
            await ensureFreshSession()
            if (inFlight !== ctl) return
            const next = (await contestService.messages(ctl.signal, slug)).data.data
            if (inFlight !== ctl) return
            const news = newsOf(next)
            const fresh = messages.value === null || quiet ? [] : news.filter((n) => !seen.has(n.key))
            seen = new Set(news.map((n) => n.key))
            messages.value = next
            error.value = false
            const [first] = fresh
            if (first) {
                info(fresh.length === 1 ? first.title : `${fresh.length} new contest messages`, {
                    description: first.text.length > 140 ? `${first.text.slice(0, 140)}…` : first.text,
                    ...(opts.action ? { action: opts.action() } : {}),
                })
            }
        } catch (err) {
            if (inFlight !== ctl) return
            error.value = true // what is shown stays
            // Removed from the contest while it was open: nothing here is theirs to read any more.
            if (isAxiosError(err) && (err.response?.status === 403 || err.response?.status === 404)) messages.value = null
        } finally {
            if (inFlight === ctl) {
                inFlight = null
                schedule()
            }
        }
    }

    function schedule() {
        if (opts.live.value && document.visibilityState !== 'hidden') timer = setTimeout(() => void load(false), MESSAGES_POLL_MS)
    }

    const onVisibilityChange = () => {
        if (document.visibilityState === 'hidden') {
            if (timer !== null) clearTimeout(timer)
            timer = null
        } else if (opts.live.value && timer === null && inFlight === null) {
            void load(false)
        }
    }

    watch([opts.slug, opts.canManage], () => {
        messages.value = null
        error.value = false
        void load(true)
    })
    watch(opts.live, () => {
        if (inFlight === null) void load(false)
    })
    onMounted(() => {
        document.addEventListener('visibilitychange', onVisibilityChange)
        void load(true)
    })
    onBeforeUnmount(() => {
        document.removeEventListener('visibilitychange', onVisibilityChange)
        stop()
    })

    return { messages, error, refresh: () => load(true) }
}
