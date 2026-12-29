<template>
    <div class="flex flex-col gap-3">
        <!-- Toolbar (contest enrollment design §5.3): the board's state and age on the left, finding people on the right. -->
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
            <!-- Not a live region: the age ticks every second while the contest runs. -->
            <p class="inline-flex items-center gap-2 text-sm text-ink-2" data-test="board-status">
                <span v-if="phase === 'RUNNING'" aria-hidden="true"
                    class="size-2 rounded-full bg-primary motion-safe:animate-pulse" />
                <Flag v-else-if="phase === 'ENDED'" class="size-4" aria-hidden="true" />
                <CalendarClock v-else class="size-4" aria-hidden="true" />
                {{ statusText }}
            </p>
            <span class="flex-1" />
            <div class="relative w-full sm:w-56">
                <Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input v-model="search" type="search" placeholder="Find a contestant" aria-label="Find a contestant" class="h-8 pl-8 text-sm" />
            </div>
            <Button v-if="canManage" variant="ghost" size="sm" data-test="export" :disabled="exporting" @click="exportCsv">
                <Download class="size-4" aria-hidden="true" />
                {{ exporting ? 'Exporting…' : 'Export CSV' }}
            </Button>
            <Button v-if="viewerId" variant="ghost" size="sm" data-test="my-row" :disabled="!hasMyRow"
                :title="hasMyRow ? 'Scroll to your row' : 'You are not on this board'" @click="scrollToMine">
                <LocateFixed class="size-4" aria-hidden="true" />
                My row
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Refresh the scoreboard" :disabled="loading" @click="load">
                <RefreshCw class="size-4" :class="loading ? 'motion-safe:animate-spin' : ''" aria-hidden="true" />
            </Button>
        </div>

        <div v-if="board?.frozen" data-test="frozen" class="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-primary-soft px-3.5 py-2.5 text-sm text-info-ink">
            <Snowflake class="size-4 shrink-0" aria-hidden="true" />
            <template v-if="canManage">
                <span class="min-w-0 flex-1"><b class="font-semibold">Frozen for contestants.</b> You see the real scores.</span>
                <Button v-if="phase === 'ENDED'" variant="outline" size="sm" data-test="reveal" @click="revealing = true">Reveal the results</Button>
            </template>
            <span v-else class="min-w-0 flex-1">The scoreboard is frozen. Later tries show as <b class="font-semibold">?</b> until the organisers reveal the results.</span>
        </div>
        <ConfirmDialog v-if="canManage" v-model:open="revealing" title="Reveal the results?"
            description="Everyone sees the final scoreboard right away. It can't be frozen again." confirm-label="Reveal" tone="neutral"
            :busy="unfreezing" @confirm="unfreeze" />

        <!-- Only the first read shows the skeleton: a background poll keeps the board as it is, with no refresh bar. -->
        <ListStateShell :loading="loading && !board" :error="error ? 'Check your connection and try again.' : null"
            :has-data="!!board" :empty="allRows.length === 0 && labels.length === 0" :rows="5"
            empty-title="No one is on the scoreboard yet" :empty-hint="emptyHint" @retry="load">
            <template #skeleton>
                <div class="flex flex-col border-t border-rule-2" aria-busy="true">
                    <div v-for="n in 5" :key="n" class="flex h-12 items-center gap-4 border-b border-border">
                        <span class="sk w-full" />
                    </div>
                </div>
            </template>

            <p v-if="officialRows.length > 0" class="text-sm text-ink-2" data-test="board-summary">{{ summary }}</p>

            <!-- The rows sit 12 px outside the column so their text lines up with the page head. -->
            <div class="-mx-3">
                <Table>
                    <caption class="sr-only">Scoreboard: solved problems first, then the lowest penalty in minutes</caption>
                    <TableHeader class="sticky top-0 z-[2] bg-card">
                        <TableRow class="hover:bg-transparent">
                            <!-- Rank and Contestant stay in view while the problem columns scroll (phones, many problems). -->
                            <TableHead scope="col" class="sticky left-0 z-[1] w-16 min-w-16 bg-card">Rank</TableHead>
                            <TableHead scope="col" class="sticky left-16 z-[1] min-w-32 bg-card">Contestant</TableHead>
                            <TableHead scope="col" class="w-18 text-right">Solved</TableHead>
                            <TableHead scope="col" class="w-20 text-right">Penalty</TableHead>
                            <TableHead v-for="label in labels" :key="label" scope="col" class="w-16 min-w-16 text-center align-top">
                                <RouterLink v-if="canOpenProblems" :to="`${ROUTE_PATH.CONTESTS}/${slug}/problems/${label}`"
                                    class="font-semibold text-foreground hover:text-primary hover:underline">{{ label }}</RouterLink>
                                <span v-else class="font-semibold text-foreground">{{ label }}</span>
                                <span v-if="allRows.length > 0" class="block text-xs font-normal tabular-nums text-muted-foreground"
                                    :title="`${solvedCounts[label] ?? 0} solved`">{{ solvedCounts[label] ?? 0 }}</span>
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        <TableRow v-if="rows.length === 0" class="hover:bg-transparent">
                            <TableCell :colspan="4 + labels.length" class="h-auto whitespace-normal py-8 text-center text-ink-2">
                                <template v-if="allRows.length > 0">No contestant matches “{{ search.trim() }}”.</template>
                                <template v-else-if="phase === 'UPCOMING'">{{ emptyHint }}</template>
                                <template v-else>
                                    <span class="block font-medium text-foreground">No one is on the scoreboard yet</span>
                                    <span class="mt-0.5 block text-sm">{{ emptyHint }}</span>
                                </template>
                            </TableCell>
                        </TableRow>
                        <!-- h-16 on the pinned and problem cells fits a solved cell's two lines, so every row keeps one height and a
                             first accept does not push the rows below it down. A table cell's height is its minimum. -->
                        <TableRow v-for="row in rows" :key="rowKey(row)" :ref="(el) => rememberRow(rowKey(row), el)"
                            :data-user="rowKey(row)" :aria-current="isMine(row) ? 'true' : undefined"
                            class="group" :class="isMine(row) ? 'bg-primary-soft hover:bg-primary-soft' : ''">
                            <TableCell class="sticky left-0 z-[1] h-16 text-sm tabular-nums transition-colors motion-reduce:transition-none"
                                :class="isMine(row) ? 'bg-primary-soft' : 'bg-card group-hover:bg-muted'" data-col="rank">
                                <span class="inline-flex items-center gap-1">
                                    <Medal v-if="!isZero(row) && !row.virtual && row.rank <= 3" class="size-4" :class="MEDAL_INK[row.rank]" aria-hidden="true" />
                                    <span v-if="isZero(row)" :title="'Registered, nothing counted yet'">-</span>
                                    <span v-else>{{ row.rank }}</span>
                                </span>
                            </TableCell>
                            <TableCell class="sticky left-16 z-[1] h-16 whitespace-normal break-words transition-colors motion-reduce:transition-none"
                                :class="isMine(row) ? 'bg-primary-soft' : 'bg-card group-hover:bg-muted'" data-col="user">
                                <!-- The username, else the name (a Google account's username is its email address, which
                                     identity never shows), linked to the profile. -->
                                <RouterLink v-if="publicHandle(row.user.username) || row.user.name" :to="profilePath(row.user)"
                                    class="font-medium text-foreground hover:text-primary hover:underline">{{ publicName(row.user) }}</RouterLink>
                                <!-- Identity did not know this user (or was down): the id's start tells rows apart. -->
                                <span v-else class="text-muted-foreground" :title="row.user.id">{{ publicName(row.user) }}</span>
                                <span v-if="publicHandle(row.user.username) && row.user.name" class="block text-xs text-muted-foreground">{{ row.user.name }}</span>
                                <Badge v-if="row.virtual" variant="neutral" class="mt-0.5">Virtual</Badge>
                            </TableCell>
                            <TableCell class="text-right text-sm tabular-nums" data-col="solved">{{ row.solved }}</TableCell>
                            <TableCell class="text-right text-sm tabular-nums" data-col="penalty">{{ row.penalty }}</TableCell>
                            <TableCell v-for="label in labels" :key="label" :data-label="label"
                                :data-first="firstByLabel[label] === rowKey(row) ? 'true' : undefined"
                                class="h-16 text-center text-sm tabular-nums" :class="cellClass(row.problems[label], firstByLabel[label] === rowKey(row))">
                                <template v-if="row.problems[label]?.solved">
                                    <span aria-hidden="true" class="flex flex-col items-center leading-tight">
                                        <span class="inline-flex items-center gap-0.5 text-sm font-semibold">
                                            <Star v-if="firstByLabel[label] === rowKey(row)" class="size-3 fill-current" aria-hidden="true" />{{ solvedMark(row.problems[label]!) }}
                                        </span>
                                        <span class="text-xs">{{ row.problems[label]!.minutes }}</span>
                                    </span>
                                    <span class="sr-only">{{ solvedText(row.problems[label]!) }}</span>
                                    <span v-if="firstByLabel[label] === rowKey(row)" class="sr-only">, first to solve</span>
                                </template>
                                <template v-else-if="row.problems[label]?.pending">
                                    <span aria-hidden="true" class="text-sm font-semibold">? {{ row.problems[label]!.pending }}</span>
                                    <span class="sr-only">{{ pendingText(row.problems[label]!) }}</span>
                                </template>
                                <template v-else-if="row.problems[label]?.attempts">
                                    <span aria-hidden="true" class="text-sm font-semibold">-{{ row.problems[label]!.attempts }}</span>
                                    <span class="sr-only">{{ tries(row.problems[label]!.attempts) }}, not solved</span>
                                </template>
                            </TableCell>
                        </TableRow>
                    </TableBody>
                </Table>
            </div>

            <p v-if="allRows.length > 0" class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span class="inline-flex items-center gap-1"><Star class="size-3 fill-current text-success-ink" aria-hidden="true" />first to solve</span>
                <span><span class="font-semibold text-success-ink">+N</span> solved, N wrong tries before, time in minutes</span>
                <span><span class="font-semibold text-destructive-ink">-N</span> tried, not solved</span>
                <span v-if="board?.frozen && !canManage"><span class="font-semibold text-info-ink">? N</span> N tries since the freeze, result hidden</span>
                <span><span class="font-semibold">-</span> registered, nothing counted yet</span>
            </p>
        </ListStateShell>
    </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch, type ComponentPublicInstance } from 'vue'
import axios from 'axios'
import { CalendarClock, Download, Flag, LocateFixed, Medal, RefreshCw, Search, Snowflake, Star } from 'lucide-vue-next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import ListStateShell from '@/components/common/ListStateShell.vue'
import { ensureFreshSession } from '@/api/refreshSession'
import { useToast } from '@/composables/useToast'
import contestService from '@/services/contestService'
import { SCOREBOARD_POLL_MS } from '@/lib/contestTime'
import { downloadCsv, toCsv } from '@/lib/csv'
import { getErrorMessage } from '@/lib/errorMessage'
import { profilePath, publicHandle, publicName } from '@/lib/publicName'
import { ROUTE_PATH } from '@/constants/routePath'
import type { ContestPhase, Scoreboard, ScoreboardCell, ScoreboardRow } from '@/types/contest'

const props = withDefaults(defineProps<{
    slug: string
    phase: ContestPhase
    endsAt?: string
    offsetMs?: number
    /** The signed-in viewer: their row is marked and "My row" scrolls to it. */
    viewerId?: string | null
    /** Whether the label heads link to the problems (the viewer may open them). */
    canOpenProblems?: boolean
    /** contest:update: real scores during a freeze, the export and the reveal. */
    canManage?: boolean
    /** The viewer's virtual contest: its row among the official ones. `phase` and `endsAt` are then the virtual ones. */
    virtual?: boolean
}>(), { endsAt: undefined, offsetMs: 0, viewerId: null, canOpenProblems: false, canManage: false, virtual: false })

const board = shallowRef<Scoreboard | null>(null)
const loading = ref(false)
const error = ref(false)
const search = ref('')
/** When the board last landed, and a clock that ticks every second while shown (for "updated Ns ago"). */
const updatedAt = ref<number | null>(null)
const now = ref(Date.now())

const labels = computed(() => board.value?.labels ?? [])
const allRows = computed(() => board.value?.rows ?? [])
const rows = computed(() => {
    const needle = search.value.trim().toLowerCase()
    if (!needle) return allRows.value
    return allRows.value.filter((r) =>
        [r.user.username, r.user.name, publicName(r.user)].some((s) => s?.toLowerCase().includes(needle)))
})
/** A contestant who takes the contest again virtually has two rows; the official numbers count the official one only. */
const officialRows = computed(() => allRows.value.filter((r) => !r.virtual))
const rowKey = (row: ScoreboardRow) => (row.virtual ? `virtual:${row.user.id}` : row.user.id)
const isMine = (row: ScoreboardRow) => row.user.id === props.viewerId && !!row.virtual === props.virtual
const isZero = (row: ScoreboardRow) => row.solved === 0 && Object.keys(row.problems).length === 0
const MEDAL_INK: Record<number, string> = { 1: 'text-warning-ink', 2: 'text-muted-foreground', 3: 'text-ink-2' }

/** Per label: who solved it first (the lowest accept minute; ties go to the higher-ranked row, listed first). */
const firstByLabel = computed<Record<string, string>>(() => {
    const first: Record<string, { id: string; minutes: number }> = {}
    for (const row of officialRows.value) {
        for (const [label, cell] of Object.entries(row.problems)) {
            if (!cell.solved || cell.minutes === null) continue
            const best = first[label]
            if (!best || cell.minutes < best.minutes) first[label] = { id: rowKey(row), minutes: cell.minutes }
        }
    }
    return Object.fromEntries(Object.entries(first).map(([label, f]) => [label, f.id]))
})
const solvedCounts = computed<Record<string, number>>(() => {
    const counts: Record<string, number> = {}
    for (const row of officialRows.value) {
        for (const [label, cell] of Object.entries(row.problems)) if (cell.solved) counts[label] = (counts[label] ?? 0) + 1
    }
    return counts
})
const summary = computed(() => {
    const n = officialRows.value.length
    const solvers = officialRows.value.filter((r) => r.solved > 0).length
    let earliest: { label: string; row: ScoreboardRow; minutes: number } | null = null
    for (const row of officialRows.value) {
        for (const [label, cell] of Object.entries(row.problems)) {
            if (cell.solved && cell.minutes !== null && (!earliest || cell.minutes < earliest.minutes)) earliest = { label, row, minutes: cell.minutes }
        }
    }
    const parts = [`${n} ${n === 1 ? 'contestant' : 'contestants'}`, `${solvers} solved at least one`]
    if (earliest) parts.push(`first solve: ${earliest.label} by ${publicName(earliest.row.user)} at ${earliest.minutes}`)
    return parts.join('. ') + '.'
})

const ageSeconds = computed(() => (updatedAt.value === null ? 0 : Math.max(0, Math.floor((now.value - updatedAt.value) / 1000))))
const statusText = computed(() => {
    if (props.phase === 'UPCOMING') return 'Opens at the start'
    if (props.virtual) {
        return props.phase === 'ENDED' ? 'Final standings, with your virtual contest'
            : `The standings at this minute of the contest, updated ${ageSeconds.value}s ago`
    }
    if (props.phase === 'ENDED') return board.value?.frozen ? 'The contest has ended' : 'Final standings'
    return `Live, updated ${ageSeconds.value}s ago`
})
const emptyHint = computed(() =>
    props.phase === 'UPCOMING'
        ? 'The scoreboard fills in once the contest starts.'
        : 'Contestants appear here once their first submission is judged.',
)

const solvedMark = (c: ScoreboardCell) => (c.attempts > 1 ? `+${c.attempts - 1}` : '+')
const tries = (n: number) => (n === 1 ? '1 wrong try' : `${n} wrong tries`)
const solvedText = (c: ScoreboardCell) =>
    `Solved at minute ${c.minutes}` + (c.attempts > 1 ? ` after ${tries(c.attempts - 1)}` : '')
const cellClass = (c: ScoreboardCell | undefined, first: boolean) => {
    if (c?.solved) return first ? 'text-success-ink bg-[color-mix(in_oklch,var(--success-ink)_14%,transparent)]' : 'text-success-ink bg-[color-mix(in_oklch,var(--success-ink)_8%,transparent)]'
    if (c?.pending) return 'text-info-ink'
    return c?.attempts ? 'text-destructive-ink' : ''
}
const pendingText = (c: ScoreboardCell) =>
    `${c.pending === 1 ? '1 try' : `${c.pending} tries`} since the freeze, result hidden` + (c.attempts > 0 ? `, after ${tries(c.attempts)}` : '')

// --- What a contest manager does with the board ---
const { success: successToast, error: errorToast } = useToast()
const revealing = ref(false)
const unfreezing = ref(false)
const unfreeze = async () => {
    if (unfreezing.value) return
    unfreezing.value = true
    try {
        await contestService.unfreeze(props.slug)
        successToast('Results revealed')
        void load()
    } catch (err) {
        errorToast(getErrorMessage(err, "Couldn't reveal the results. Try again."))
    } finally {
        unfreezing.value = false
        revealing.value = false
    }
}

const exporting = ref(false)
const exportCell = (c: ScoreboardCell | undefined) => {
    if (!c) return ''
    // Words, not the board's +N and -N: a spreadsheet would read those as formulas.
    if (c.solved) return `solved at ${c.minutes}` + (c.attempts > 1 ? ` after ${tries(c.attempts - 1)}` : '')
    return c.attempts ? tries(c.attempts) : ''
}
const exportCsv = async () => {
    if (exporting.value) return
    exporting.value = true
    try {
        await ensureFreshSession()
        const { labels: heads, rows: all } = (await contestService.scoreboard(new AbortController().signal, props.slug)).data.data
        // Only a session that has ended is shown pending tries: that file would hold the frozen scores.
        if (all.some((r) => Object.values(r.problems).some((c) => c.pending > 0))) {
            errorToast('Your session expired. Log in again to export the real scores.')
            return
        }
        downloadCsv(`scoreboard-${props.slug}.csv`, toCsv([
            ['rank', 'username', 'name', 'solved', 'penalty', ...heads],
            ...all.map((r) => [isZero(r) ? '' : String(r.rank), r.user.username ?? r.user.id, r.user.name ?? '', String(r.solved), String(r.penalty),
                ...heads.map((label) => exportCell(r.problems[label]))]),
        ]))
    } catch (err) {
        errorToast(getErrorMessage(err, "Couldn't export the scoreboard. Try again."))
    } finally {
        exporting.value = false
    }
}

// --- "My row": the viewer's row, scrolled into view on request ---
const rowEls = new Map<string, Element>()
const rememberRow = (id: string, el: Element | ComponentPublicInstance | null) => {
    const element = el && '$el' in (el as object) ? (el as ComponentPublicInstance).$el as Element : (el as Element | null)
    if (element) rowEls.set(id, element)
    else rowEls.delete(id)
}
const myRow = computed(() => allRows.value.find(isMine))
const hasMyRow = computed(() => !!myRow.value)
const scrollToMine = () => {
    if (!myRow.value) return
    rowEls.get(rowKey(myRow.value))?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

// --- Reading and polling (unchanged from before the redesign): 15 s while running, paused while hidden, a grace
// period after the end. ---
let timer: ReturnType<typeof setTimeout> | null = null
let inFlight: AbortController | null = null
let stopped = false
const hidden = () => document.visibilityState === 'hidden'
const GRACE_MS = 120_000
const GRACE_POLLS = GRACE_MS / SCOREBOARD_POLL_MS
let graceLeft = 0
const pastGrace = () => !!props.endsAt && Date.now() + (props.offsetMs ?? 0) >= Date.parse(props.endsAt) + GRACE_MS
const polls = () =>
    !stopped && !pastGrace() && (props.phase === 'RUNNING' || (props.phase === 'ENDED' && graceLeft > 0)) && !hidden()

const load = async () => {
    if (timer !== null) clearTimeout(timer)
    timer = null
    inFlight?.abort()
    const ctl = new AbortController()
    inFlight = ctl
    loading.value = true
    try {
        // The scoreboard is public and answers a lapsed session as anonymous: a private contest would refuse its own
        // contestant, and a frozen one hide the real scores from its admin.
        if (props.viewerId) await ensureFreshSession()
        if (inFlight !== ctl) return
        const res = await (props.virtual
            ? contestService.virtualScoreboard(ctl.signal, props.slug)
            : contestService.scoreboard(ctl.signal, props.slug))
        if (inFlight !== ctl) return
        board.value = res.data.data
        updatedAt.value = Date.now()
        now.value = updatedAt.value
        error.value = false
    } catch (err) {
        if (inFlight !== ctl || axios.isCancel(err)) return
        error.value = true
    } finally {
        if (inFlight === ctl) {
            inFlight = null
            loading.value = false
            if (polls()) {
                if (props.phase === 'ENDED') graceLeft--
                timer = setTimeout(load, SCOREBOARD_POLL_MS)
            }
        }
    }
}

// The age ticks once a second while the component is shown (a setTimeout chain: the page's fake timers drive it).
let tick: ReturnType<typeof setTimeout> | null = null
const startTicking = () => {
    if (tick !== null) return
    const step = () => {
        now.value = Date.now()
        tick = stopped ? null : setTimeout(step, 1_000)
    }
    tick = setTimeout(step, 1_000)
}

const onVisibilityChange = () => {
    if (hidden()) {
        if (timer !== null) clearTimeout(timer)
        timer = null
    } else if (polls() && timer === null && inFlight === null) {
        void load()
    }
}
watch(
    () => props.slug,
    () => {
        board.value = null
        void load()
    },
)
watch(
    [() => props.phase, () => props.virtual],
    ([phase], [before]) => {
        graceLeft = before === 'RUNNING' && phase === 'ENDED' ? GRACE_POLLS : 0
        void load()
    },
)
onMounted(() => {
    document.addEventListener('visibilitychange', onVisibilityChange)
    void load()
    startTicking()
})
onBeforeUnmount(() => {
    stopped = true
    document.removeEventListener('visibilitychange', onVisibilityChange)
    if (timer !== null) clearTimeout(timer)
    if (tick !== null) clearTimeout(tick)
    inFlight?.abort()
})
</script>
