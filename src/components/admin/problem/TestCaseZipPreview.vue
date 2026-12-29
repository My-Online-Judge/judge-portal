<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { ChevronRight, Eye } from 'lucide-vue-next'
import { formatSize } from '@/lib/fileSize'
import { PREVIEW_BYTES, previewTestCases, type TestCasePreview, type TestCaseZip } from '@/lib/testCaseZip'

/** The test cases of a chosen zip, to check before the problem is created. */
const props = defineProps<{ zip: TestCaseZip }>()

const rows = ref<TestCasePreview[]>([])
const failed = ref(false)

const firstLine = (text: string) => text.split('\n', 1)[0]

// The zip being read: another one, or leaving, stops the reading of the last.
let current: TestCaseZip | null = null
onUnmounted(() => (current = null))

const load = async (zip: TestCaseZip) => {
    current = zip
    rows.value = []
    failed.value = false
    try {
        for await (const row of previewTestCases(zip)) {
            if (current !== zip) return
            rows.value.push(row)
        }
    } catch {
        if (current === zip) failed.value = true
    }
}
watch(() => props.zip, load, { immediate: true })
</script>

<template>
    <div class="min-w-0 overflow-hidden rounded-lg border border-border">
        <ul class="max-h-96 divide-y divide-border overflow-y-auto" aria-label="Test cases in the .zip">
            <li v-for="row in rows" :key="row.name">
                <details class="group">
                    <summary
                        class="grid cursor-pointer list-none grid-cols-[1rem_3rem_minmax(0,1fr)_minmax(0,1fr)_1rem] items-center gap-2 px-3 py-2 text-xs outline-none hover:bg-accent/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset [&::-webkit-details-marker]:hidden"
                    >
                        <ChevronRight class="size-4 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
                        <span class="truncate font-mono text-muted-foreground">{{ row.name }}</span>
                        <span v-for="part in [row.input, row.output]" :key="part === row.input ? 'in' : 'out'" class="min-w-0">
                            <span class="block truncate font-mono text-foreground">{{ firstLine(part.text) }}</span>
                            <span class="text-muted-foreground tabular-nums">{{ formatSize(part.size) }}</span>
                        </span>
                        <span v-if="zip.samples?.includes(row.name)" title="Shown to solvers">
                            <Eye class="size-4 text-muted-foreground" aria-hidden="true" />
                            <span class="sr-only">Shown to solvers</span>
                        </span>
                    </summary>
                    <div class="grid min-w-0 grid-cols-1 gap-3 px-3 pt-1 pb-3 sm:grid-cols-2">
                        <div v-for="part in [{ label: 'Input', ...row.input }, { label: 'Expected output', ...row.output }]" :key="part.label" class="min-w-0">
                            <p class="mb-1 text-xs font-medium text-muted-foreground">{{ part.label }}</p>
                            <pre class="max-h-60 overflow-auto rounded-lg border border-border bg-code-bg p-3 font-mono text-xs break-words whitespace-pre-wrap text-foreground" tabindex="0" :aria-label="`${part.label} of test case ${row.name}`">{{ part.text }}</pre>
                            <p v-if="part.size > PREVIEW_BYTES" class="mt-1 text-xs text-muted-foreground">
                                Only the start is shown. The whole file is {{ formatSize(part.size) }}.
                            </p>
                        </div>
                    </div>
                </details>
            </li>
        </ul>
        <p v-if="failed" role="alert" class="border-t border-border px-3 py-2 text-xs text-destructive-ink">
            The rest of this .zip can't be read. Zip the files again and replace it.
        </p>
        <p v-else-if="rows.length < zip.cases.length" class="border-t border-border px-3 py-2 text-xs text-muted-foreground tabular-nums">
            Reading {{ rows.length }} of {{ zip.cases.length }}
        </p>
    </div>
</template>
