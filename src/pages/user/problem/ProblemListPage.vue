<template>
    <div class="flex flex-col gap-6">
        <PageHeader
            title="Problems"
            :description="description">
            <template #actions><span class="manga-label"><Terminal class="size-3.5" aria-hidden="true" />Practice arena</span></template>
        </PageHeader>

        <div class="manga-card-grid grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_264px]">
            <section aria-label="Problem list" class="order-2 min-w-0 manga-panel manga-stack-mobile-item rounded-xl border border-border bg-card px-4 pt-4 lg:order-none lg:px-5 lg:pt-5">
                <MangaPlank title="Problem library" subtitle="Find your next challenge" :icon="ListChecks" class="mb-5">
                    <span v-if="pagination" class="rounded border border-current px-2 py-1 font-mono text-xs">{{ pagination.totalElements }}</span>
                </MangaPlank>
                <SearchBar
                    ref="searchBar"
                    :search="search"
                    :difficulty="difficulty"
                    :tag="tag"
                    @update:search="onSearch"
                    @update:difficulty="onDifficulty"
                    @clear-tag="onTag('')">
                    <template #view-options>
                        <label for="problem-list-show-tags" class="inline-flex min-h-11 shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 text-xs font-medium text-ink-2 sm:flex-row sm:gap-1.5 sm:text-sm">
                            <Switch id="problem-list-show-tags" v-model="showTags" aria-label="Show tags" class="problem-tags-switch" />
                            Tags
                        </label>
                    </template>
                </SearchBar>
                <ListStateShell
                    :loading="isLoading"
                    :error="error ? 'error' : null"
                    :has-data="!!response"
                    :empty="problems.length === 0"
                    :filtered="isFiltered"
                    :filter-summary="filterSummary"
                    empty-title="No problems yet"
                    empty-hint="Problems appear here once an admin publishes them."
                    @retry="fetchProblems"
                    @clear-filters="clearFilters"
                >
                    <template #skeleton>
                        <div class="flex flex-col border-t border-rule-2" aria-busy="true">
                            <div v-for="n in 8" :key="n" class="flex h-13 items-center gap-4 border-b border-border">
                                <span class="sk w-full max-w-65" />
                                <span class="sk ml-auto w-16 shrink-0" />
                                <span class="sk hidden w-12 shrink-0 sm:block" />
                            </div>
                        </div>
                    </template>
                    <ProblemTable :problems="problems" :show-tags="showTags" />
                </ListStateShell>
                <!-- The final row provides the divider. Pagination wraps within the list surface when the rail narrows the column. -->
                <div class="[&>div]:mt-0 [&>div]:border-t-0 sm:[&>div]:flex-wrap [&_p]:whitespace-nowrap">
                    <PaginationFooter :pagination="pagination" @change-page="onPageChange" @update:size="onSizeChange" />
                </div>
            </section>

            <!-- The rail, a column beside the table from lg up. Under lg it steps aside (contents): the tag row goes above
                 the table and the contests below the pager. The contests carry their own order so that, with nothing to
                 show, no empty grid item is left to add a gap. -->
            <aside aria-label="Filters" class="manga-card-stack manga-desktop-stack contents lg:flex lg:min-w-0 lg:flex-col">
                <TagCloud :selected="tag" class="order-1 lg:order-none" @select="onTag" />
                <UpcomingContests class="manga-stack-mobile-item order-3 min-w-0 lg:order-none" />
                <div class="manga-stack-item hidden lg:block">
                    <section class="practice-guide manga-panel rounded-lg bg-card" aria-label="Practice workflow">
                        <div class="border-b-2 border-[var(--ink-outline)] px-4 py-3"><h2 class="flex items-center gap-2 text-sm font-bold"><Zap class="size-4 text-[var(--sakura)]" aria-hidden="true" />One step closer</h2></div>
                        <div class="relative p-4">
                            <BarberConnector vertical class="practice-connector" />
                            <ol class="relative flex flex-col gap-5">
                                <li v-for="(step, i) in practiceSteps" :key="step.title" class="flex items-start gap-3">
                                    <span class="practice-step">{{ i + 1 }}</span>
                                    <div><p class="text-sm font-semibold">{{ step.title }}</p><p class="mt-0.5 text-xs text-muted-foreground">{{ step.hint }}</p></div>
                                </li>
                            </ol>
                        </div>
                        <p class="border-t border-border bg-muted px-4 py-3 text-xs text-muted-foreground">Every accepted solution starts with an attempt.</p>
                    </section>
                </div>
            </aside>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, defineAsyncComponent } from 'vue'
import { useStorage } from '@vueuse/core'
import { Terminal, ListChecks, Zap } from 'lucide-vue-next'
import MangaPlank from '@/components/common/MangaPlank.vue'
import BarberConnector from '@/components/common/BarberConnector.vue'
import { Switch } from '@/components/ui/switch'

import { useSlashFocus } from '@/composables/useSlashFocus'
import SearchBar from '@/components/problem/SearchBar.vue'
import ProblemTable from '@/components/problem/ProblemTable.vue'
import TagCloud from '@/components/problem/TagCloud.vue'
import PageHeader from '@/components/common/PageHeader.vue'
import PaginationFooter from '@/components/common/PaginationFooter.vue'
import ListStateShell from '@/components/common/ListStateShell.vue'
import { useFetch } from '@/composables/useFetch'
import problemService from '@/services/problemService'
import { difficultyToHardness } from '@/types/problem'

const practiceSteps = [
    { title: 'Pick a challenge', hint: 'Explore a topic. Read the statement.' },
    { title: 'Build your solution', hint: 'Write code and run the sample tests.' },
    { title: 'Make it accepted', hint: 'Submit and follow each verdict.' },
]

// The sidebar's contests card loads on its own, so no contest code joins the /problems initial closure. It shows
// nothing until it has something to show anyway.
const UpcomingContests = defineAsyncComponent(() => import('@/components/contest/UpcomingContests.vue'))

const page = ref(0)
const size = ref(10)
const search = ref('')
const difficulty = ref('all')
const tag = ref('')
const showTags = useStorage('oj:problems:show-tags', true)
const searchBar = ref<InstanceType<typeof SearchBar> | null>(null)

const { data: response, isLoading, error, execute } = useFetch(problemService.getProblems, {
    immediate: false
})

const problems = computed(() => response.value?.data || [])
const pagination = computed(() => response.value?.pagination)

const description = computed(() => {
    const total = pagination.value?.totalElements
    const tail = 'from your first loop to graphs and dynamic programming.'
    if (total === undefined) return `From your first loop to graphs and dynamic programming.`
    return `${total} ${total === 1 ? 'problem' : 'problems'}, ${tail}`
})

const isFiltered = computed(() => !!search.value || difficulty.value !== 'all' || !!tag.value)
const filterSummary = computed(() => {
    const parts: string[] = []
    if (search.value) parts.push(search.value)
    if (difficulty.value !== 'all') parts.push(difficulty.value.charAt(0).toUpperCase() + difficulty.value.slice(1))
    if (tag.value) parts.push(tag.value)
    return parts.join(', ')
})

const fetchProblems = () => {
    execute({
        page: page.value,
        size: size.value,
        search: search.value || undefined,
        hardnessLevel: difficultyToHardness(difficulty.value),
        tag: tag.value || undefined
    })
}

// Any filter change resets to the first page.
const onSearch = (value: string) => {
    if (value === search.value) return
    search.value = value
    page.value = 0
    fetchProblems()
}

const onDifficulty = (value: string) => {
    difficulty.value = value
    page.value = 0
    fetchProblems()
}

// Clicking the active tag again clears it.
const onTag = (value: string) => {
    tag.value = value === tag.value ? '' : value
    page.value = 0
    fetchProblems()
}

const clearFilters = () => {
    search.value = ''
    difficulty.value = 'all'
    tag.value = ''
    page.value = 0
    fetchProblems()
}

const onPageChange = (newPage: number) => {
    page.value = newPage
    fetchProblems()
}

const onSizeChange = (newSize: number) => {
    size.value = newSize
    page.value = 0
    fetchProblems()
}

useSlashFocus(searchBar)

// Initial fetch
fetchProblems()
</script>
