<template>
    <section
        class="relative min-w-0 overflow-hidden manga-panel rounded-xl border border-border bg-card"
        :class="dragging && 'ring-2 ring-primary'"
        aria-labelledby="tc-title"
        @dragenter="onDragOver"
        @dragover="onDragOver"
        @dragleave="onDragLeave"
        @drop="onDrop"
    >
        <!-- Panel header -->
        <div class="flex flex-wrap items-center gap-3 border-b border-border px-5 py-4">
            <h3 id="tc-title" class="text-sm font-semibold text-foreground">Test cases</h3>
            <span v-if="loaded && !loadError" class="text-xs text-muted-foreground tabular-nums">{{ summary }}</span>
            <div v-if="canManage" class="ml-auto flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="secondary" :disabled="busy" @click="zipInput?.click()">
                    <Upload class="size-4" />
                    Upload .zip
                </Button>
                <Button type="button" size="sm" variant="secondary" :disabled="busy" @click="openAdd">
                    <Plus class="size-4" />
                    Add test case
                </Button>
                <Button type="button" size="sm" variant="secondary" :disabled="busy || !testCases.length" @click="pointsOpen = true">
                    <Scale class="size-4" />
                    Points
                </Button>
                <input
                    ref="zipInput"
                    type="file"
                    accept=".zip"
                    class="sr-only"
                    tabindex="-1"
                    aria-label="Choose a test-case .zip"
                    @change="onZipPick"
                >
            </div>
        </div>

        <FileDropHint v-if="dragging" />

        <ListStateShell
            :loading="loading"
            :error="loadError ? 'The request failed. Check your connection and try again.' : null"
            :has-data="loaded"
            :empty="testCases.length === 0"
            :rows="4"
            empty-title="No test cases yet"
            :empty-hint="canManage ? 'Add one, or drop a .zip on this card.' : 'None have been added.'"
            @retry="load"
        >
            <div class="overflow-x-auto">
                <table class="dt min-w-[640px]">
                    <thead>
                        <tr>
                            <th class="w-12 pl-3.5">#</th>
                            <th>Input</th>
                            <th>Expected output</th>
                            <th v-if="totalPoints" class="w-28">Points</th>
                            <th class="w-[150px]">Visibility</th>
                            <th v-if="canManage" class="w-11"><span class="sr-only">Actions</span></th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="tc in testCases" :key="tc.id">
                            <td class="h-[52px] pl-3.5 font-mono text-muted-foreground">{{ tc.name }}</td>
                            <td class="h-[52px] max-w-[16rem]">
                                <span class="block truncate font-mono text-xs text-foreground">{{ firstLine(tc.inputPreview) }}</span>
                                <span class="text-xs text-muted-foreground tabular-nums">{{ formatSize(tc.inputSize) }}</span>
                            </td>
                            <td class="h-[52px] max-w-[16rem]">
                                <span class="block truncate font-mono text-xs text-foreground">{{ firstLine(tc.outputPreview) }}</span>
                                <span class="text-xs text-muted-foreground tabular-nums">{{ formatSize(tc.outputSize) }}</span>
                            </td>
                            <td v-if="totalPoints" class="h-[52px]">
                                <span class="block text-sm text-foreground tabular-nums">{{ tc.points }}</span>
                                <span v-if="tc.subtask != null" class="text-xs text-muted-foreground tabular-nums">Subtask {{ tc.subtask }}</span>
                            </td>
                            <td class="h-[52px]">
                                <span class="flex items-center gap-2 text-sm">
                                    <Switch
                                        :model-value="tc.sample"
                                        :disabled="!canManage || switching.has(tc.id)"
                                        :class="switching.has(tc.id) && 'opacity-60'"
                                        :aria-label="`Sample test ${tc.name}`"
                                        @update:model-value="(v: boolean) => onToggle(tc, v)"
                                    />
                                    <span class="inline-flex min-w-[50px] items-center gap-1.5" aria-live="polite">
                                        <template v-if="switching.has(tc.id)">
                                            <Loader2 class="size-[13px] animate-spin motion-reduce:animate-none" aria-hidden="true" />
                                            Saving
                                        </template>
                                        <template v-else-if="tc.sample">
                                            <Eye class="size-[13px]" aria-hidden="true" />
                                            Sample
                                        </template>
                                        <template v-else>
                                            <Lock class="size-[13px]" aria-hidden="true" />
                                            Hidden
                                        </template>
                                    </span>
                                </span>
                            </td>
                            <td v-if="canManage" class="act h-[52px]">
                                <RowActionsMenu :label="`test case ${tc.name}`" :items="actionsFor(tc)" />
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </ListStateShell>

        <p v-if="!loadError" class="border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
            Sample tests are shown to students with their input, expected output and their own output. Hidden tests show only pass or fail.
        </p>

        <!-- Add / edit -->
        <TestCaseDialog
            v-model:open="dialogOpen"
            :mode="dialogMode"
            :initial="dialogInitial"
            :oversized="dialogOversized"
            :busy="saving"
            @save="onSave"
        />

        <TestCasePointsDialog v-model:open="pointsOpen" :test-cases="testCases" :busy="saving" @save="onSavePoints" />

        <!-- Hidden to sample -->
        <ConfirmDialog
            :open="openOpen"
            :title="`Make test case ${openTarget?.name ?? ''} a sample?`"
            description="Students will see its input, expected output and their own output in every submission of this problem, including past ones."
            confirm-label="Make sample"
            :destructive="false"
            @update:open="(v) => (openOpen = v)"
            @confirm="confirmOpen"
        />

        <!-- Delete -->
        <ConfirmDialog
            :open="deleteOpen"
            :title="`Delete test case ${deleteTarget?.name ?? ''}?`"
            description="The problem is re-packaged without it."
            confirm-label="Delete test case"
            :busy="deleting"
            @update:open="(v) => (deleteOpen = v)"
            @confirm="confirmDelete"
        />

        <!-- Import zip -->
        <ConfirmDialog
            :open="zipOpen"
            :title="`Import test cases from ${zipName}?`"
            :description="`They are added after the existing ${testCases.length} test cases.`"
            confirm-label="Import test cases"
            :destructive="false"
            :busy="importing"
            @update:open="(v) => { if (!v) clearZip() }"
            @confirm="doImport"
        />
    </section>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch, reactive } from 'vue'
import axios from 'axios'
import { Download, Eye, Loader2, Lock, Pencil, Plus, Scale, Trash2, Upload } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import ListStateShell from '@/components/common/ListStateShell.vue'
import RowActionsMenu from '@/components/common/RowActionsMenu.vue'
import type { RowAction } from '@/components/common/rowActions'
import FileDropHint from '@/components/admin/problem/FileDropHint.vue'
import TestCaseDialog from '@/components/admin/problem/TestCaseDialog.vue'
import TestCasePointsDialog from '@/components/admin/problem/TestCasePointsDialog.vue'
import { useFileDrop } from '@/composables/useFileDrop'
import { useToast } from '@/composables/useToast'
import { getErrorMessage } from '@/lib/errorMessage'
import { downloadText } from '@/lib/download'
import { formatSize } from '@/lib/fileSize'
import testCaseService from '@/services/testCaseService'
import type { TestCasePoints, TestCaseSummary } from '@/types/testCase'

// Files over 1 MiB are replaced through file pickers instead of edited inline.
const EDIT_LIMIT_BYTES = 1048576

const props = defineProps<{
    slug: string
    canManage: boolean
}>()

const { triggerToast, error: errorToast } = useToast()

const testCases = ref<TestCaseSummary[]>([])
const loading = ref(false)
const loadError = ref(false)
const loaded = ref(false)

const switching = reactive(new Set<string>())
const saving = ref(false)
const deleting = ref(false)
const importing = ref(false)
const busy = computed(() => saving.value || deleting.value || importing.value)

const dialogOpen = ref(false)
const dialogMode = ref<'add' | 'edit'>('add')
const dialogInitial = ref<{ input: string; output: string } | null>(null)
const dialogOversized = ref(false)
const editing = ref<TestCaseSummary | null>(null)
const pointsOpen = ref(false)

// Targets stay set after their dialog closes so the title survives the close animation.
const openTarget = ref<TestCaseSummary | null>(null)
const openOpen = ref(false)
const deleteTarget = ref<TestCaseSummary | null>(null)
const deleteOpen = ref(false)
const zipOpen = ref(false)
const zipName = ref('')
const zipInput = ref<HTMLInputElement | null>(null)
const zipFile = ref<File | null>(null)

const totalPoints = computed(() => testCases.value.reduce((sum, t) => sum + t.points, 0))
const summary = computed(() => {
    const n = testCases.value.length
    const m = testCases.value.filter((t) => t.sample).length
    const points = totalPoints.value ? `, ${totalPoints.value} points` : ''
    return `${n} ${n === 1 ? 'test' : 'tests'}: ${m} sample, ${n - m} hidden${points}`
})

const firstLine = (s: string) => s.split('\n')[0]

let controller: AbortController | null = null

const load = async () => {
    controller?.abort()
    const ac = new AbortController()
    controller = ac
    loading.value = true
    loadError.value = false
    try {
        const res = await testCaseService.getTestCases(ac.signal, props.slug)
        if (controller !== ac) return
        testCases.value = res.data.data ?? []
        loaded.value = true
    } catch (e) {
        if (controller !== ac || axios.isCancel(e)) return
        loadError.value = true
    } finally {
        if (controller === ac) loading.value = false
    }
}

const replaceRow = (row: TestCaseSummary) => {
    testCases.value = testCases.value.map((t) => (t.id === row.id ? row : t))
}

// Sample/Hidden switch: flips at once and saves right away; a failed request flips it back.
const onToggle = (tc: TestCaseSummary, value: boolean) => {
    if (value) {
        openTarget.value = tc
        openOpen.value = true
    }
    else void applySample(tc, false)
}

const rowOf = (id: string) => testCases.value.find((t) => t.id === id)

const applySample = async (tc: TestCaseSummary, sample: boolean) => {
    const before = tc.sample
    switching.add(tc.id)
    replaceRow({ ...(rowOf(tc.id) ?? tc), sample })
    try {
        const res = await testCaseService.setSample(props.slug, tc.id, sample)
        // Merge only the flag: whatever shape the response has, the row keeps its sizes and previews.
        replaceRow({ ...(rowOf(tc.id) ?? tc), sample: res.data.data?.sample ?? sample })
    } catch (e) {
        replaceRow({ ...(rowOf(tc.id) ?? tc), sample: before })
        errorToast("Couldn't change the test case", {
            description: getErrorMessage(e, `Test case ${tc.name} is still ${before ? 'a sample' : 'hidden'}.`),
        })
    } finally {
        switching.delete(tc.id)
    }
}

const confirmOpen = async () => {
    const tc = openTarget.value
    openOpen.value = false
    if (tc) await applySample(tc, true)
}

const openAdd = () => {
    editing.value = null
    dialogMode.value = 'add'
    dialogInitial.value = null
    dialogOversized.value = false
    dialogOpen.value = true
}

const openEdit = async (tc: TestCaseSummary) => {
    editing.value = tc
    dialogMode.value = 'edit'
    if (tc.inputSize > EDIT_LIMIT_BYTES || tc.outputSize > EDIT_LIMIT_BYTES) {
        dialogInitial.value = null
        dialogOversized.value = true
        dialogOpen.value = true
        return
    }
    try {
        const res = await testCaseService.getTestCase(props.slug, tc.id)
        const full = res.data.data
        dialogInitial.value = { input: full?.input ?? '', output: full?.output ?? '' }
        dialogOversized.value = false
        dialogOpen.value = true
    } catch (e) {
        triggerToast(getErrorMessage(e, 'Could not load the test case.'), 'error')
    }
}

const onSave = async ({ input, output }: { input: Blob; output: Blob }) => {
    saving.value = true
    try {
        if (editing.value) {
            const res = await testCaseService.updateTestCase(props.slug, editing.value.id, input, output)
            if (res.data.data) replaceRow(res.data.data)
            triggerToast('Test case updated', 'success')
        } else {
            await testCaseService.addTestCase(props.slug, input, output)
            triggerToast('Test case added', 'success')
        }
        dialogOpen.value = false
        await load()
    } catch (e) {
        triggerToast(getErrorMessage(e, 'Could not save the test case.'), 'error')
    } finally {
        saving.value = false
    }
}

const onSavePoints = async (points: Record<string, TestCasePoints>) => {
    saving.value = true
    try {
        await testCaseService.setPoints(props.slug, points)
        triggerToast('Points saved', 'success')
        pointsOpen.value = false
        await load()
    } catch (e) {
        triggerToast(getErrorMessage(e, 'Could not save the points.'), 'error')
    } finally {
        saving.value = false
    }
}

const download = async (tc: TestCaseSummary) => {
    try {
        const res = await testCaseService.getTestCase(props.slug, tc.id)
        const full = res.data.data
        if (!full) return
        downloadText(`${tc.name}.in`, full.input)
        downloadText(`${tc.name}.out`, full.output)
    } catch (e) {
        triggerToast(getErrorMessage(e, 'Could not download the test case.'), 'error')
    }
}

const actionsFor = (tc: TestCaseSummary): RowAction[] => [
    { label: 'Edit', icon: Pencil, onSelect: () => void openEdit(tc) },
    { label: 'Download', icon: Download, onSelect: () => void download(tc) },
    { label: 'Delete…', icon: Trash2, destructive: true, onSelect: () => { deleteTarget.value = tc; deleteOpen.value = true } },
]

const confirmDelete = async () => {
    const target = deleteTarget.value
    if (!target) return
    deleting.value = true
    try {
        await testCaseService.remove(props.slug, target.id)
        triggerToast('Test case deleted', 'success')
        deleteOpen.value = false
        await load()
    } catch (e) {
        triggerToast(getErrorMessage(e, 'Could not delete the test case.'), 'error')
    } finally {
        deleting.value = false
    }
}

const pickZip = (file: File | null) => {
    zipFile.value = file
    if (file) {
        zipName.value = file.name
        zipOpen.value = true
    }
}

const onZipPick = (e: Event) => pickZip((e.target as HTMLInputElement).files?.[0] ?? null)

// The whole card takes a dragged .zip, through the same confirm as the picker.
const { dragging, onDragOver, onDragLeave, onDrop } = useFileDrop(
    () => props.canManage && !busy.value,
    (file) => {
        if (file.name.toLowerCase().endsWith('.zip')) pickZip(file)
        else errorToast('Only .zip files can be imported', { description: `${file.name} isn't a .zip.` })
    },
)

const clearZip = () => {
    zipFile.value = null
    zipOpen.value = false
    if (zipInput.value) zipInput.value.value = ''
}

const doImport = async () => {
    if (!zipFile.value) return
    importing.value = true
    try {
        const res = await testCaseService.importTestCases(props.slug, zipFile.value)
        const count = res.data.data?.length ?? 0
        triggerToast(`Imported ${count} test case${count === 1 ? '' : 's'}`, 'success')
        clearZip()
        await load()
    } catch (e) {
        triggerToast(getErrorMessage(e, 'Could not import test cases.'), 'error')
    } finally {
        importing.value = false
    }
}

// Reload when the host navigates to a different problem on the same instance.
watch(() => props.slug, () => {
    clearZip()
    loaded.value = false
    load()
})

onMounted(load)
</script>
