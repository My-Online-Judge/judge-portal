<template>
    <div class="flex flex-col gap-6">
        <PageHeader title="Compare solutions"
            description="Finds accepted solutions of one contest problem that are alike once names, comments and layout are set aside. A high score is a reason to read both, not proof of copying." />

        <div class="min-w-0 overflow-hidden manga-panel rounded-xl border border-border bg-card">
            <ListStateShell :loading="contestLoading" :error="contestError ? 'Check your connection and try again.' : null"
                :has-data="contest !== null" :empty="problems.length === 0" :rows="2" empty-title="No problems to compare"
                empty-hint="This contest has no problems, or your account may not see them." @retry="loadContest">
                <div class="flex flex-wrap items-end gap-3 px-4 py-3.5">
                    <div class="max-w-full min-w-0">
                        <Select v-model="problemSlug">
                            <SelectTrigger aria-label="Problem"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem v-for="p in problems" :key="p.problemSlug" :value="p.problemSlug">{{ p.label }}. {{ p.title }}</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <Button :disabled="comparing" @click="compare">{{ comparing ? 'Comparing…' : 'Compare' }}</Button>
                </div>
            </ListStateShell>
            <p v-if="compareError" role="alert" class="border-t border-border px-4 py-3 text-sm text-destructive-ink">{{ compareError }}</p>
        </div>

        <div v-if="report" class="min-w-0 overflow-hidden manga-panel rounded-xl border border-border bg-card" data-test="report">
            <p role="status" class="px-4 py-3 text-sm text-ink-2">{{ summary }}</p>
            <div v-if="report.pairs.length > 0" class="overflow-x-auto border-t border-border">
                <table class="dt">
                    <thead>
                        <tr>
                            <th class="num w-24 pl-4">Alike</th>
                            <th>Contestants</th>
                            <th><span class="sr-only">Actions</span></th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="pair in report.pairs" :key="pairKey(pair)" :class="isShown(pair) ? 'bg-primary-soft' : ''">
                            <td class="num pl-4">{{ pair.percent }}%</td>
                            <td class="break-words whitespace-normal">
                                {{ nameOf(pair.left) }} <span class="text-muted-foreground">and</span> {{ nameOf(pair.right) }}
                            </td>
                            <td class="act">
                                <Button variant="outline" size="sm" :aria-pressed="isShown(pair)"
                                    :aria-label="`Read ${nameOf(pair.left)} and ${nameOf(pair.right)} side by side`" @click="show(pair)">Read</Button>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>

        <section v-if="shown" ref="sources" class="flex min-w-0 scroll-mt-4 flex-col gap-3" aria-labelledby="pair-heading">
            <h2 id="pair-heading" class="font-display text-lg font-semibold">{{ shown.percent }}% alike</h2>
            <div class="grid min-w-0 gap-4 lg:grid-cols-2">
                <SimilarSource v-for="side in [shown.left, shown.right]" :key="side.submissionId" :side="side" />
            </div>
        </section>
    </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import PageHeader from '@/components/common/PageHeader.vue'
import ListStateShell from '@/components/common/ListStateShell.vue'
import SimilarSource from '@/components/admin/contest/SimilarSource.vue'
import { useFetch } from '@/composables/useFetch'
import { ensureFreshSession } from '@/api/refreshSession'
import contestService from '@/services/contestService'
import submissionService from '@/services/submissionService'
import { getErrorMessage } from '@/lib/errorMessage'
import { publicName } from '@/lib/publicName'
import type { SimilarityPair, SimilaritySide } from '@/types/submission'

const route = useRoute()
const {
    data: contest, isLoading: contestLoading, error: contestError, execute: readContest,
} = useFetch(contestService.get, { immediate: false, transform: (res) => res.data })
const {
    data: report, isLoading: comparing, error: reportError, execute: readReport,
} = useFetch(submissionService.similarity, { immediate: false, transform: (res) => res.data })

const problems = computed(() => contest.value?.problems ?? [])
const problemSlug = ref('')
const shown = shallowRef<SimilarityPair | null>(null)

const loadContest = async () => {
    // A public read: a lapsed session would answer as a stranger, whom a private contest shows no problems.
    await ensureFreshSession()
    await readContest(String(route.params.slug ?? ''))
    problemSlug.value = problems.value[0]?.problemSlug ?? ''
}
void loadContest()

const compareError = computed(() => (reportError.value ? getErrorMessage(reportError.value, "Couldn't compare the solutions. Try again.") : ''))
const compare = () => {
    if (!contest.value || !problemSlug.value) return
    clear()
    void readReport(contest.value.id, problemSlug.value)
}
/** A report belongs to the problem it was made for. */
const clear = () => {
    report.value = null
    shown.value = null
}
watch(problemSlug, clear)

const summary = computed(() => {
    const r = report.value
    if (!r) return ''
    const parts = [`Compared ${r.compared} accepted ${r.compared === 1 ? 'solution' : 'solutions'}, the last one of each contestant.`]
    if (r.tooShort > 0) parts.push(`${r.tooShort} too short to compare.`)
    if (r.truncated) parts.push('There were more: only the newest were compared.')
    if (r.pairs.length === 0) parts.push('No two are alike enough to list.')
    return parts.join(' ')
})

const nameOf = (side: SimilaritySide) => publicName({ id: side.userId, username: side.username })
const pairKey = (pair: SimilarityPair) => `${pair.left.submissionId}:${pair.right.submissionId}`
const isShown = (pair: SimilarityPair) => pair === shown.value
const sources = useTemplateRef<HTMLElement>('sources')
const show = async (pair: SimilarityPair) => {
    shown.value = pair
    await nextTick()
    sources.value?.scrollIntoView({ block: 'start' })
}
</script>
