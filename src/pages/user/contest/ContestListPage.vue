<template>
    <div class="flex flex-col gap-6">
        <PageHeader title="Contests"
            description="Timed problem sets, ranked live by problems solved and then by penalty time. Some are open to everyone signed in; others ask you to register first." />

        <ListStateShell :loading="isLoading" :error="error ? 'Check your connection and try again.' : null"
            :has-data="!!list" :empty="total === 0" :rows="4" empty-title="No contests yet"
            empty-hint="Contests appear here once an admin publishes them." @retry="load">
            <template #skeleton>
                <div class="flex flex-col border-t border-rule-2" aria-busy="true">
                    <div v-for="n in 4" :key="n" class="flex h-13 items-center gap-4 border-b border-border">
                        <span class="sk w-full max-w-65" />
                        <span class="sk ml-auto w-24 shrink-0" />
                    </div>
                </div>
            </template>
            <div class="manga-card-stack manga-card-stack-spaced flex flex-col">
                <!-- Running first, then upcoming, then past (contest enrollment design §5.1). An empty section stays,
                     with one quiet line, so the page keeps its shape between contests. -->
                <section v-for="sec in sections" :key="sec.key" :aria-labelledby="`contests-${sec.key}`"
                    class="min-w-0 manga-panel rounded-xl border border-border bg-card">
                    <div class="px-4 py-3 sm:px-5 sm:py-4">
                        <MangaPlank :title="sec.title" :heading-id="`contests-${sec.key}`" class="manga-plank-compact">
                            <span class="rounded border border-current px-1.5 py-0.5 font-mono text-xs">{{ sec.items.length }}</span>
                        </MangaPlank>
                    </div>
                    <p v-if="sec.items.length === 0" class="border-t border-border px-5 py-5 text-sm text-ink-2" :data-test="`empty-${sec.key}`">
                        {{ sec.empty }}
                    </p>
                    <!-- The same rows form tickets on small screens, keeping one countdown and enrollment control per contest. -->
                    <div v-else class="min-w-0 overflow-hidden rounded-b-xl">
                        <Table class="contest-ticket-table">
                            <TableHeader role="rowgroup" class="max-lg:sr-only">
                                <TableRow role="row" class="hover:bg-transparent">
                                    <TableHead role="columnheader" scope="col">Title</TableHead>
                                    <TableHead role="columnheader" scope="col" class="lg:w-48">Status</TableHead>
                                    <TableHead scope="col" class="hidden w-44 lg:table-cell">Start</TableHead>
                                    <TableHead scope="col" class="hidden w-28 lg:table-cell">Duration</TableHead>
                                    <TableHead scope="col" class="hidden w-24 text-right lg:table-cell">Problems</TableHead>
                                    <TableHead role="columnheader" scope="col" class="lg:w-36 text-right"><span class="sr-only">Action</span></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody role="rowgroup">
                                <!-- The whole row opens the contest from a click handler; the title link stays the row's one link
                                     and its tab stop. A ::after overlay on the link would need the row as its containing block, and
                                     WebKit ignores position: relative on a tr, so every overlay would resolve against the table wrapper. -->
                                <TableRow v-for="c in sec.items" :key="c.slug" role="row" class="contest-ticket group cursor-pointer" @click="openRow($event, c.slug)">
                                    <TableCell role="cell" class="contest-ticket-main whitespace-normal break-words">
                                        <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                                            <RouterLink :to="`${ROUTE_PATH.CONTESTS}/${c.slug}`"
                                                class="min-w-0 text-base font-medium text-foreground group-hover:text-primary group-hover:underline">{{ c.title }}</RouterLink>
                                            <Badge v-if="c.status === 'DRAFT'" variant="neutral">Draft</Badge>
                                        </div>
                                        <!-- The kind, in one quiet line (text, no chip), and whether the viewer is in. -->
                                        <p class="mt-0.5 text-sm text-ink-2" data-test="kind">
                                            <template v-if="needsRegistration(c.enrollment)">
                                                {{ ENROLLMENT_NAMES[c.enrollment] }}, {{ registered(c.enrolledCount) }}
                                            </template>
                                            <template v-else>Open to everyone</template>
                                            <span v-if="c.enrolled" class="ml-2 inline-flex items-center gap-1 text-success-ink">
                                                <Check class="size-3.5" aria-hidden="true" />You are registered
                                            </span>
                                        </p>
                                        <!-- Under lg: the start, then the length and size. -->
                                        <div class="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm tabular-nums text-ink-2 lg:hidden">
                                            <time :datetime="c.startsAt">{{ formatContestDate(c.startsAt) }}</time>
                                            <span>{{ lengthOf(c) }}, {{ c.problemCount === 1 ? '1 problem' : `${c.problemCount} problems` }}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell role="cell" class="contest-ticket-status py-2">
                                        <ContestStatus :phase="sec.phase" />
                                        <!-- A span, not a p: the base p rule sets text-wrap, which would let the cell wrap. -->
                                        <span v-if="sec.key !== 'past'" class="block text-sm text-ink-2">
                                            {{ sec.key === 'running' ? 'Ends in' : 'Starts in' }}
                                            <ContestCountdown :target="sec.key === 'running' ? c.endsAt : c.startsAt"
                                                :offset-ms="offsetMs" class="text-sm text-foreground" @elapsed="load" />
                                        </span>
                                    </TableCell>
                                    <TableCell class="hidden text-sm tabular-nums text-ink-2 lg:table-cell">{{ formatContestDate(c.startsAt) }}</TableCell>
                                    <TableCell class="hidden text-sm tabular-nums text-ink-2 lg:table-cell">{{ lengthOf(c) }}</TableCell>
                                    <TableCell class="hidden text-right text-sm tabular-nums text-ink-2 lg:table-cell">{{ c.problemCount }}</TableCell>
                                    <TableCell role="cell" class="contest-ticket-action py-2 text-right">
                                        <EnrollmentAction :contest="c" size="sm" @changed="load" />
                                    </TableCell>
                                </TableRow>
                            </TableBody>
                        </Table>
                    </div>
                </section>
            </div>
        </ListStateShell>
    </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { Check } from 'lucide-vue-next'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import PageHeader from '@/components/common/PageHeader.vue'
import MangaPlank from '@/components/common/MangaPlank.vue'
import ListStateShell from '@/components/common/ListStateShell.vue'
import ContestCountdown from '@/components/contest/ContestCountdown.vue'
import ContestStatus from '@/components/contest/ContestStatus.vue'
import EnrollmentAction from '@/components/contest/EnrollmentAction.vue'
import { ENROLLMENT_NAMES, needsRegistration } from '@/lib/contestEnrollment'
import contestService from '@/services/contestService'
import { useAuthStore } from '@/stores/auth'
import { useFetch } from '@/composables/useFetch'
import { formatContestDate, formatDuration, serverOffsetMs } from '@/lib/contestTime'
import { ROUTE_PATH } from '@/constants/routePath'
import type { ContestSummary } from '@/types/contest'

const { data: list, isLoading, error, execute } = useFetch(contestService.list, { transform: (res) => res.data })
const load = () => void execute()

// "Log in to register" signs the viewer in on this page: the rows then learn whether they are registered.
const authStore = useAuthStore()
watch(() => authStore.user?.id ?? null, () => load())

const router = useRouter()
// A click anywhere on a row opens its contest, unless the click means something else: another button or a
// modifier (the browser's own open-in-tab gestures), the link or a button inside the row, or a text selection.
const openRow = (e: MouseEvent, slug: string) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    if (e.target instanceof Element && e.target.closest('a, button, sakuga-button')) return
    if (window.getSelection()?.toString()) return
    void router.push(`${ROUTE_PATH.CONTESTS}/${slug}`)
}

const lengthOf = (c: ContestSummary) => formatDuration(Date.parse(c.endsAt) - Date.parse(c.startsAt))
const registered = (n: number) => (n === 1 ? '1 registered' : `${n} registered`)

const offsetMs = ref(0)
watch(list, (l) => {
    if (l) offsetMs.value = serverOffsetMs(l.serverTime, Date.now())
})

const sections = computed(() => {
    const l = list.value
    if (!l) return []
    return [
        { key: 'running', title: 'Running', phase: 'RUNNING' as const, items: l.running, empty: 'No running contests' },
        { key: 'upcoming', title: 'Upcoming', phase: 'UPCOMING' as const, items: l.upcoming, empty: 'No upcoming contests' },
        { key: 'past', title: 'Past', phase: 'ENDED' as const, items: l.past, empty: 'No past contests yet' },
    ]
})
const total = computed(() => sections.value.reduce((n, s) => n + s.items.length, 0))
</script>
