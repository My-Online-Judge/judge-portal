<template>
    <div ref="root" class="problem-search flex flex-wrap items-center gap-3 border-b border-border pb-4">
        <div class="flex w-full min-w-0 items-center gap-4 sm:w-96 xl:flex-1">
            <div class="relative min-w-0 flex-1">
                <Search class="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <SakugaInput ref="searchInput" v-model="localSearch" type="search" :placeholder="narrow ? 'Title or slug' : 'Search by title or slug'" aria-label="Search problems" class="sakuga-search-field" />
                <!-- The key hint gives way to the browser's own clear button once there is something to clear. -->
                <kbd v-if="!localSearch" aria-hidden="true"
                    class="pointer-events-none absolute right-2 top-1/2 inline-flex h-5 min-w-5 -translate-y-1/2 items-center justify-center rounded-sm border border-rule-2 bg-background px-1 font-mono text-xs text-ink-2">/</kbd>
            </div>
            <slot name="view-options" />
        </div>

        <sakuga-tabs v-if="tabsReady" label="Difficulty" class="sakuga-difficulty-tabs" :selected.attr="selectedDifficulty" @change="onDifficultyChange">
            <option v-for="opt in options" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </sakuga-tabs>
        <div v-else role="group" aria-label="Difficulty" class="inline-flex max-w-full gap-1">
            <Button v-for="opt in options" :key="opt.value" variant="secondary" size="sm" type="button" :aria-pressed="difficulty === opt.value"
                @click="selectDifficulty(opt.value)">{{ opt.label }}</Button>
        </div>

        <Badge v-if="tag" variant="primary">
            {{ tag }}
            <Button variant="ghost" type="button" class="cursor-pointer rounded-sm opacity-80 hover:opacity-100" :aria-label="`Remove tag filter ${tag}`"
                @click="emit('clear-tag')">
                <X class="size-3" />
            </Button>
        </Badge>
    </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useMediaQuery, watchDebounced } from '@vueuse/core'
import { Search, X } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import SakugaInput from '@/components/sakuga/SakugaInput.vue'
import { loadSakuga } from '@/lib/sakugaLoader'

const props = withDefaults(defineProps<{
    search?: string
    difficulty?: string
    tag?: string
}>(), {
    search: '',
    difficulty: 'all',
    tag: '',
})

const emit = defineEmits<{
    (e: 'update:search', value: string): void
    (e: 'update:difficulty', value: string): void
    (e: 'clear-tag'): void
}>()

const options = [
    { value: 'all', label: 'All' },
    { value: 'easy', label: 'Easy' },
    { value: 'medium', label: 'Medium' },
    { value: 'hard', label: 'Hard' },
]

const tabsReady = ref(!!window.customElements?.get('sakuga-tabs'))
const narrow = useMediaQuery('(width < 360px)')
const selectedDifficulty = computed(() => Math.max(0, options.findIndex((option) => option.value === props.difficulty)))
let disposed = false
onMounted(async () => {
    if (tabsReady.value || !window.customElements) return
    try {
        await loadSakuga('tabs')
        if (!disposed) tabsReady.value = true
    } catch { /* The difficulty buttons remain usable if the local script cannot load. */ }
})
onBeforeUnmount(() => { disposed = true })

function selectDifficulty(value: string) {
    if (value !== props.difficulty && options.some((option) => option.value === value)) emit('update:difficulty', value)
}
function onDifficultyChange(event: Event) {
    const detail = (event as CustomEvent<{ value?: string }>).detail
    if (detail?.value) selectDifficulty(detail.value)
}

const root = ref<HTMLElement | null>(null)
const searchInput = ref<InstanceType<typeof SakugaInput> | null>(null)

// Local mirror of the keyword so typing is smooth; emit is debounced.
const localSearch = ref(props.search)

// Keep local in sync if the parent resets search externally.
watch(() => props.search, (v) => {
    if (v !== localSearch.value) localSearch.value = v
})

watchDebounced(localSearch, (v) => emit('update:search', String(v)), { debounce: 250 })

defineExpose({
    focus: () => searchInput.value?.focus(),
})
</script>
