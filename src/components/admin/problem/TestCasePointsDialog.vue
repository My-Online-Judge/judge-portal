<template>
    <Dialog :open="open" @update:open="onOpenChange">
        <DialogContent class="sm:max-w-xl">
            <DialogHeader>
                <DialogTitle>Points</DialogTitle>
                <DialogDescription>
                    A test earns its points when it passes. Tests with the same subtask number earn theirs only when all of them pass.
                    With 0 points everywhere, a submission has to pass every test.
                </DialogDescription>
            </DialogHeader>

            <form class="flex flex-col gap-4" novalidate @submit.prevent="onSave">
                <div class="max-h-[50vh] overflow-auto rounded-lg border border-border">
                    <table class="dt">
                        <thead>
                            <tr>
                                <th class="pl-3.5">Test</th>
                                <th class="w-32">Points</th>
                                <th class="w-32">Subtask</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="row in rows" :key="row.id">
                                <td class="pl-3.5">
                                    <span class="font-mono">{{ row.name }}</span>
                                    <span class="ml-2 text-xs text-muted-foreground">{{ row.sample ? 'Sample' : 'Hidden' }}</span>
                                </td>
                                <td>
                                    <NativeInput
                                        v-model="row.points"
                                        inputmode="numeric"
                                        class="h-8 font-mono"
                                        :aria-label="`Points for test ${row.name}`"
                                        :aria-invalid="!pointsOk(row)"
                                        :aria-describedby="pointsOk(row) ? undefined : 'tc-points-error'"
                                    />
                                </td>
                                <td>
                                    <NativeInput
                                        v-model="row.subtask"
                                        inputmode="numeric"
                                        class="h-8 font-mono"
                                        placeholder="None"
                                        :aria-label="`Subtask for test ${row.name}`"
                                        :aria-invalid="!subtaskOk(row)"
                                        :aria-describedby="subtaskOk(row) ? undefined : 'tc-points-error'"
                                    />
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <p v-if="!valid" id="tc-points-error" role="alert" class="text-xs text-destructive-ink">
                    Points are whole numbers from 0 to 1000. A subtask is a whole number from 1 to 100, or empty.
                </p>
                <p v-else class="text-sm text-muted-foreground" aria-live="polite">
                    <b class="tabular font-semibold text-foreground">{{ total }}</b> points in all.
                    Submissions judged before keep their score until you rejudge the problem.
                </p>

                <DialogFooter>
                    <Button type="button" variant="outline" :disabled="busy" @click="requestClose">Cancel</Button>
                    <Button type="submit" :disabled="!canSave">
                        <Loader2 v-if="busy" class="size-4 animate-spin" />
                        Save
                    </Button>
                </DialogFooter>
            </form>
        </DialogContent>
    </Dialog>

    <ConfirmDialog
        v-model:open="discardOpen"
        title="Discard unsaved changes?"
        description="The points you changed are lost."
        confirm-label="Discard"
        @confirm="discard"
    />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Loader2 } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import NativeInput from '@/components/ui/input/NativeInput.vue'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import type { TestCasePoints, TestCaseSummary } from '@/types/testCase'

const props = defineProps<{ open: boolean; testCases: TestCaseSummary[]; busy?: boolean }>()
const emit = defineEmits<{
    'update:open': [value: boolean]
    /** Only the tests that changed, by id. */
    save: [points: Record<string, TestCasePoints>]
}>()

// Kept as typed: a number field reads "1x" as empty, which would save as no subtask.
interface Row {
    id: string
    name: string
    sample: boolean
    points: string
    subtask: string
}

const toRow = (tc: TestCaseSummary): Row => ({
    id: tc.id, name: tc.name, sample: tc.sample, points: String(tc.points), subtask: String(tc.subtask ?? ''),
})

const rows = ref<Row[]>([])
const before = ref<Row[]>([])
const discardOpen = ref(false)

// Seeded on opening only: a list that reloads behind the dialog must not drop what is typed.
watch(
    () => props.open,
    (open) => {
        if (!open) return
        rows.value = props.testCases.map(toRow)
        before.value = props.testCases.map(toRow)
        discardOpen.value = false
    },
    { immediate: true },
)

const isWhole = (text: string, min: number, max: number) =>
    /^\d+$/.test(text.trim()) && Number(text) >= min && Number(text) <= max
const pointsOk = (row: Row) => isWhole(row.points, 0, 1000)
const subtaskOk = (row: Row) => row.subtask.trim() === '' || isWhole(row.subtask, 1, 100)

const valid = computed(() => rows.value.every((row) => pointsOk(row) && subtaskOk(row)))
const total = computed(() => rows.value.reduce((sum, row) => sum + Number(row.points), 0))
const changed = computed(() =>
    rows.value.filter((row, i) => row.points !== before.value[i].points || row.subtask !== before.value[i].subtask),
)
const canSave = computed(() => !props.busy && valid.value && changed.value.length > 0)

function requestClose() {
    if (props.busy) return
    if (changed.value.length) discardOpen.value = true
    else emit('update:open', false)
}

function onOpenChange(value: boolean) {
    if (value) emit('update:open', true)
    else requestClose()
}

function discard() {
    discardOpen.value = false
    emit('update:open', false)
}

function onSave() {
    if (!canSave.value) return
    emit('save', Object.fromEntries(changed.value.map((row) => [
        row.id,
        { points: Number(row.points), subtask: row.subtask.trim() === '' ? null : Number(row.subtask) },
    ])))
}
</script>
