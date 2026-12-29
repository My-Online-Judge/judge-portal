<script setup lang="ts">
import { computed, ref } from 'vue'
import { ClipboardCopy, FileArchive, FileCode, Loader2, Upload, X } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import FileDropHint from '@/components/admin/problem/FileDropHint.vue'
import TestCaseZipPreview from '@/components/admin/problem/TestCaseZipPreview.vue'
import TestCaseEditor, { type TestCasePair } from '@/components/admin/problem/TestCaseEditor.vue'
import { useFileDrop } from '@/composables/useFileDrop'
import { formatSize } from '@/lib/fileSize'
import { readTestCaseZip, type TestCaseZip } from '@/lib/testCaseZip'

/**
 * The test cases of a problem being created: typed as pairs, or taken from a .zip. A chosen zip hides the typed pairs
 * and keeps them, so removing it brings them back.
 */
const props = defineProps<{
    sample: TestCasePair
    error?: string
    disabled?: boolean
}>()
const pairs = defineModel<TestCasePair[]>('pairs', { required: true })
const zip = defineModel<TestCaseZip | null>('zip', { required: true })
// The checker an imported package brings; it judges whichever test cases are sent.
const checker = defineModel<Uint8Array | null>('checker', { default: null })

const SHOWN_IGNORED = 5

const picker = ref<HTMLInputElement | null>(null)
const reading = ref(false)
const zipError = ref('')

const pickZip = async (file: File) => {
    reading.value = true
    zipError.value = ''
    try {
        const result = await readTestCaseZip(file)
        if ('error' in result) zipError.value = result.error
        else zip.value = result
    } catch {
        zipError.value = `${file.name} can't be read. Choose it again.`
    } finally {
        reading.value = false
    }
}

const onPick = (e: Event) => {
    const input = e.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = '' // the same file can be chosen again after a fix
    if (file) void pickZip(file)
}

const { dragging, onDragOver, onDragLeave, onDrop } = useFileDrop(() => !props.disabled && !reading.value, pickZip)

const ignored = computed(() => {
    const names = zip.value?.ignored ?? []
    const more = names.length - SHOWN_IGNORED
    return names.slice(0, SHOWN_IGNORED).join(', ') + (more > 0 ? ` and ${more} more` : '')
})

const hasSample = computed(() => !!props.sample.input.trim() && !!props.sample.output.trim())

// Fills the first empty pair, or adds one: what is typed already stays.
const copySample = () => {
    const free = pairs.value.findIndex((p) => !p.input.trim() && !p.output.trim())
    const copy = { ...props.sample }
    pairs.value = free < 0 ? [...pairs.value, copy] : pairs.value.map((p, i) => (i === free ? copy : p))
}
</script>

<template>
    <section
        class="relative min-w-0 overflow-hidden manga-panel rounded-xl border border-border bg-card"
        :class="dragging && 'ring-2 ring-primary'"
        aria-labelledby="create-tc"
        @dragenter="onDragOver"
        @dragover="onDragOver"
        @dragleave="onDragLeave"
        @drop="onDrop"
    >
        <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 border-b border-border px-5 py-3.5">
            <div class="min-w-0">
                <h3 id="create-tc" class="text-base font-medium text-foreground">
                    Test cases <span class="text-destructive-ink">*</span>
                </h3>
                <p class="mt-0.5 text-xs text-muted-foreground">
                    The judge runs every submission on these. Type them, or drop a .zip with 1.in / 1.out pairs here.
                </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
                <Button
                    v-if="!zip"
                    type="button"
                    size="sm"
                    variant="secondary"
                    :disabled="disabled || !hasSample"
                    @click="copySample"
                >
                    <ClipboardCopy class="size-4" />
                    Copy from sample
                </Button>
                <Button type="button" size="sm" variant="secondary" :disabled="disabled || reading" @click="picker?.click()">
                    <Loader2 v-if="reading" class="size-4 animate-spin" />
                    <Upload v-else class="size-4" />
                    {{ zip ? 'Replace .zip' : 'Upload .zip' }}
                </Button>
                <input
                    ref="picker"
                    type="file"
                    accept=".zip"
                    class="sr-only"
                    tabindex="-1"
                    aria-label="Choose a test-case .zip"
                    @change="onPick"
                >
            </div>
        </div>

        <FileDropHint v-if="dragging" />

        <div class="flex flex-col gap-3 p-5 sm:p-6">
            <div v-if="checker" class="flex items-start gap-3 border-b border-border pb-3" data-testid="checker-summary">
                <FileCode class="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div class="min-w-0 flex-1">
                    <p class="text-sm font-medium text-foreground">Checker from the package</p>
                    <p class="mt-0.5 text-xs text-muted-foreground">
                        spj.cpp, {{ formatSize(checker.length) }}. Without it, outputs are compared exactly.
                    </p>
                </div>
                <Button type="button" size="sm" variant="ghost" :disabled="disabled" aria-label="Remove checker" @click="checker = null">
                    <X class="size-4" />
                    Remove
                </Button>
            </div>

            <p v-if="zipError" role="alert" class="text-sm text-destructive-ink">{{ zipError }}</p>

            <div v-if="zip" class="flex items-start gap-3" data-testid="zip-summary">
                <FileArchive class="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div class="min-w-0 flex-1">
                    <p class="text-sm font-medium text-foreground" role="status">
                        {{ zip.cases.length }} {{ zip.cases.length === 1 ? 'test case' : 'test cases' }}<template v-if="zip.samples?.length">, {{ zip.samples.length }} shown to solvers</template>
                    </p>
                    <p class="mt-0.5 text-xs break-all text-muted-foreground">{{ zip.file.name }}, {{ formatSize(zip.file.size) }}</p>
                    <p v-if="zip.ignored.length" class="mt-2 text-xs break-words text-warning-ink">
                        Not used, no matching .in or .out: {{ ignored }}
                    </p>
                </div>
                <Button type="button" size="sm" variant="ghost" :disabled="disabled" aria-label="Remove .zip" @click="zip = null">
                    <X class="size-4" />
                    Remove
                </Button>
            </div>
            <TestCaseZipPreview v-if="zip" :zip="zip" />
            <template v-else>
                <TestCaseEditor v-model="pairs" :error-id="error ? 'create-tc-error' : undefined" />
                <p v-if="error" id="create-tc-error" class="text-xs text-destructive-ink">{{ error }}</p>
            </template>
        </div>
    </section>
</template>
