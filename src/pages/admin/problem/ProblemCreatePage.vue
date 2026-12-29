<template>
    <div class="flex w-full flex-col gap-6">
        <PageHeader
            title="Create problem"
            description="Add a problem to the catalog. Fields marked * are required."
        >
            <template #actions>
                <Button type="button" variant="secondary" :disabled="submitting" @click="importOpen = true">
                    <Upload class="size-4" />
                    Import from package
                </Button>
            </template>
        </PageHeader>

        <!-- Form -->
        <form ref="form" class="flex min-w-0 flex-col gap-6" novalidate @submit.prevent="onSubmit">
            <ProblemFormFields v-model="payload" v-model:errors="errors" mode="create">
                <template #after-samples>
                    <TestCaseSource
                        v-model:pairs="testCases"
                        v-model:zip="zip"
                        :sample="{ input: payload.sampleInput, output: payload.sampleOutput }"
                        :error="errors.testCases"
                        :disabled="submitting"
                    />
                </template>
            </ProblemFormFields>

            <!-- Once something is typed, the bar below takes over: one Create button at a time. -->
            <div v-if="!dirty" class="flex items-center justify-end gap-2 border-t border-border pt-4">
                <Button type="button" variant="secondary" :disabled="submitting" @click="cancel">
                    Cancel
                </Button>
                <Button type="submit" :disabled="submitting">
                    <Loader2 v-if="submitting" class="size-4 animate-spin" />
                    Create problem
                </Button>
            </div>
        </form>

        <ImportPackageDialog v-model:open="importOpen" @imported="onImported" />

        <UnsavedChangesBar
            :dirty="dirty"
            :summary="dirtySummary"
            :saving="submitting"
            save-label="Create problem"
            @save="onSubmit"
            @discard="discard"
        />

        <ConfirmDialog
            v-model:open="confirmOpen"
            title="Leave without saving?"
            description="This problem hasn't been created yet. What you've entered is lost."
            confirm-label="Leave"
            cancel-label="Stay"
            tone="neutral"
            @confirm="confirmLeave"
            @update:open="(v: boolean) => { if (!v) cancelLeave() }"
        />
    </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Loader2, Upload } from 'lucide-vue-next'
import axios from 'axios'
import JSZip from 'jszip'
import { Button } from '@/components/ui/button'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import PageHeader from '@/components/common/PageHeader.vue'
import UnsavedChangesBar from '@/components/common/UnsavedChangesBar.vue'
import { useDiscardGuard } from '@/composables/useDiscardGuard'
import ProblemFormFields, { type ProblemFormValue } from '@/components/admin/problem/ProblemFormFields.vue'
import ImportPackageDialog from '@/components/admin/problem/ImportPackageDialog.vue'
import type { TestCasePair } from '@/components/admin/problem/TestCaseEditor.vue'
import TestCaseSource from '@/components/admin/problem/TestCaseSource.vue'
import { useToast } from '@/composables/useToast'
import { getErrorMessage } from '@/lib/errorMessage'
import { PROBLEM_SLUG_TAKEN, fieldsToFix, focusFirstInvalid, validateProblemForm } from '@/lib/problemForm'
import type { TestCaseZip } from '@/lib/testCaseZip'
import problemService, { buildProblemFormData } from '@/services/problemService'
import type { CreateProblemPayload, Problem } from '@/types/problem'

const router = useRouter()
const { triggerToast } = useToast()

const emptyPayload = (): ProblemFormValue => ({
    title: '',
    problemSlug: '',
    subject: '',
    description: '',
    timeLimit: 1000,
    memoryLimit: 256,
    hardnessLevel: 1,
    inputDescription: '',
    outputDescription: '',
    sampleInput: '',
    sampleOutput: '',
    hint: '',
    status: 1,
    tags: [],
})

const payload = ref<ProblemFormValue>(emptyPayload())
const testCases = ref<TestCasePair[]>([{ input: '', output: '' }])
// Set: the cases come from this file and the typed pairs wait.
const zip = ref<TestCaseZip | null>(null)
const form = ref<HTMLFormElement | null>(null)
const errors = ref<Record<string, string>>({})
const submitting = ref(false)
const created = ref(false)

const initialTestCases = (): TestCasePair[] => [{ input: '', output: '' }]
const initialPayloadJson = JSON.stringify(payload.value)
const initialCasesJson = JSON.stringify(testCases.value)
const formDirty = computed(() => JSON.stringify(payload.value) !== initialPayloadJson)
const casesDirty = computed(() => !!zip.value || JSON.stringify(testCases.value) !== initialCasesJson)
const dirty = computed(() => !created.value && (formDirty.value || casesDirty.value))
const dirtySummary = computed(() => {
    if (formDirty.value && casesDirty.value) return 'in the problem and its test cases'
    if (casesDirty.value) return 'in the test cases'
    return 'in the problem'
})
const { confirmOpen, confirmLeave, cancelLeave } = useDiscardGuard(() => dirty.value)

const discard = () => {
    payload.value = emptyPayload()
    testCases.value = initialTestCases()
    zip.value = null
    errors.value = {}
}

// What is wrong with the cases, or nothing. A half-typed pair is named: dropping it would lose a case unnoticed.
const testCasesError = (): string | undefined => {
    if (zip.value) return undefined
    const half = testCases.value.findIndex((tc) => !tc.input.trim() !== !tc.output.trim())
    if (half >= 0) return `Test case ${half + 1} needs both an input and an output.`
    if (testCases.value.every((tc) => !tc.input.trim())) return 'Add at least one test case, or upload a .zip.'
    return undefined
}

const validate = (): Record<string, string> => {
    const e = validateProblemForm(payload.value, 'create')
    const cases = testCasesError()
    if (cases) e.testCases = cases
    return e
}

const showErrors = async (e: Record<string, string>) => {
    errors.value = e
    await nextTick()
    focusFirstInvalid(form.value)
}

// Like the other fields: the message goes away once the cases are edited.
watch([testCases, zip], () => {
    if (!errors.value.testCases) return
    const { testCases: _fixed, ...rest } = errors.value
    errors.value = rest
})

// The typed pairs as 1.in/1.out, 2.in/2.out and so on: the server pairs files by base name.
const zipTypedCases = async (slug: string): Promise<File> => {
    const archive = new JSZip()
    testCases.value
        .filter((tc) => tc.input.trim() !== '')
        .forEach((tc, i) => {
            archive.file(`${i + 1}.in`, tc.input)
            archive.file(`${i + 1}.out`, tc.output)
        })
    return new File([await archive.generateAsync({ type: 'blob' })], `${slug}.zip`, { type: 'application/zip' })
}

// A taken slug is a plain 400 here, the same as any other refused field, so the slug is looked up to tell them apart.
const isSlugTaken = async (err: unknown, slug: string): Promise<boolean> => {
    if (!axios.isAxiosError(err) || err.response?.status !== 400) return false
    try {
        await problemService.getProblemBySlug(new AbortController().signal, slug)
        return true
    } catch {
        return false // not found, or no answer: the toast then shows what the server said
    }
}

const importOpen = ref(false)

const onImported = (problem: Problem) => {
    // The form is abandoned for the imported problem: do not ask to discard it on the way out.
    created.value = true
    triggerToast('Problem imported', 'success')
    router.push({ name: 'AdminProblemDetail', params: { slug: problem.problemSlug } })
}

const cancel = () => router.push({ name: 'AdminProblems' })

const onSubmit = async () => {
    if (submitting.value) return
    const invalid = validate()
    if (Object.keys(invalid).length > 0) {
        triggerToast(fieldsToFix(invalid), 'error')
        await showErrors(invalid)
        return
    }
    errors.value = {}

    submitting.value = true
    let slugTaken = false
    try {
        const p = payload.value
        const dto: CreateProblemPayload = {
            title: p.title.trim(),
            problemSlug: p.problemSlug.trim(),
            subject: p.subject.trim(),
            description: p.description || undefined,
            timeLimit: Number(p.timeLimit),
            memoryLimit: Number(p.memoryLimit),
            hardnessLevel: Number(p.hardnessLevel),
            inputDescription: p.inputDescription,
            outputDescription: p.outputDescription,
            sampleInput: p.sampleInput,
            sampleOutput: p.sampleOutput,
            hint: p.hint || undefined,
            status: Number(p.status),
            tags: p.tags,
        }

        const file = zip.value?.file ?? (await zipTypedCases(dto.problemSlug))
        await problemService.create(buildProblemFormData(dto, file))
        created.value = true
        triggerToast('Problem created', 'success')
        router.push({ name: 'AdminProblemDetail', params: { slug: dto.problemSlug } })
    } catch (err) {
        slugTaken = await isSlugTaken(err, payload.value.problemSlug.trim())
        triggerToast(slugTaken ? 'This slug is taken' : getErrorMessage(err, 'Could not create the problem.'), 'error')
    } finally {
        submitting.value = false
    }
    // After the form is enabled again, so that the field can take the keyboard.
    if (slugTaken) await showErrors({ problemSlug: PROBLEM_SLUG_TAKEN })
}
</script>
