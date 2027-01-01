<template>
    <div class="flex w-full flex-col gap-6">
        <PageHeader
            title="Create problem"
            description="Add a problem to the catalog, or import a package from this judge or Polygon. Fields marked * are required."
        >
            <template #actions>
                <Button type="button" variant="secondary" :disabled="submitting || reading" @click="packagePicker?.click()">
                    <Loader2 v-if="reading" class="size-4 animate-spin" />
                    <Upload v-else class="size-4" />
                    Import from package
                </Button>
                <input
                    ref="packagePicker"
                    type="file"
                    accept=".zip"
                    class="sr-only"
                    tabindex="-1"
                    aria-label="Choose a problem package"
                    @change="onPackagePick"
                >
            </template>
        </PageHeader>

        <p v-if="packageError" role="alert" class="text-sm text-destructive-ink">{{ packageError }}</p>
        <div v-if="notes.length" role="status" class="rounded-lg bg-warning-soft px-3.5 py-2.5 text-sm text-warning-ink">
            <p class="font-medium">Check before you create the problem</p>
            <ul class="mt-1 list-disc space-y-1 pl-5">
                <li v-for="(note, i) in notes" :key="i">{{ note }}</li>
            </ul>
        </div>

        <!-- Form. A new key after an import: the fields start over, so a hint that came with it opens. -->
        <form ref="form" class="flex min-w-0 flex-col gap-6" novalidate @submit.prevent="onSubmit">
            <ProblemFormFields :key="imports" v-model="payload" v-model:errors="errors" mode="create">
                <template #after-samples>
                    <TestCaseSource
                        v-model:pairs="testCases"
                        v-model:zip="zip"
                        v-model:checker="checker"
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

        <ConfirmDialog
            v-model:open="replaceOpen"
            title="Replace what you've entered?"
            description="The package replaces every field and brings its own test cases."
            confirm-label="Replace"
            tone="neutral"
            @confirm="replaceWithPackage"
        />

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
import type { TestCasePair } from '@/components/admin/problem/TestCaseEditor.vue'
import TestCaseSource from '@/components/admin/problem/TestCaseSource.vue'
import { useToast } from '@/composables/useToast'
import { getErrorMessage } from '@/lib/errorMessage'
import { PROBLEM_SLUG_TAKEN, fieldsToFix, focusFirstInvalid, validateProblemForm } from '@/lib/problemForm'
import { buildProblemPackage, readProblemPackage, type ProblemPackage } from '@/lib/problemPackage'
import { readTestCaseZip, type TestCaseZip } from '@/lib/testCaseZip'
import { ensureFreshSession } from '@/api/refreshSession'
import problemService, { buildProblemFormData } from '@/services/problemService'
import type { CreateProblemPayload } from '@/types/problem'

const router = useRouter()
const { triggerToast, success } = useToast()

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
// Set by an imported package that is judged by a checker.
const checker = ref<Uint8Array | null>(null)
// What the imported package asks the admin to check.
const notes = ref<string[]>([])
const form = ref<HTMLFormElement | null>(null)
const errors = ref<Record<string, string>>({})
const submitting = ref(false)
const created = ref(false)

const initialTestCases = (): TestCasePair[] => [{ input: '', output: '' }]
const initialPayloadJson = JSON.stringify(payload.value)
const initialCasesJson = JSON.stringify(testCases.value)
const formDirty = computed(() => JSON.stringify(payload.value) !== initialPayloadJson)
const casesDirty = computed(() => !!zip.value || !!checker.value || JSON.stringify(testCases.value) !== initialCasesJson)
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
    checker.value = null
    notes.value = []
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

const packagePicker = ref<HTMLInputElement | null>(null)
const packageError = ref('')
const reading = ref(false)
const imports = ref(0)
// A package waiting for the answer to "Replace what you've entered?".
const pending = ref<ProblemPackage | null>(null)
const replaceOpen = ref(false)

const fillFrom = (pkg: ProblemPackage) => {
    payload.value = pkg.problem
    testCases.value = initialTestCases()
    zip.value = pkg.zip
    checker.value = pkg.checker
    notes.value = pkg.notes
    errors.value = {}
    imports.value++
    success('Package loaded', { description: 'Check the form, then create the problem.' })
}

const replaceWithPackage = () => {
    replaceOpen.value = false
    if (pending.value) fillFrom(pending.value)
    pending.value = null
}

const onPackagePick = async (e: Event) => {
    const input = e.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = '' // the same file can be chosen again after a fix
    if (!file) return
    reading.value = true
    packageError.value = ''
    try {
        const pkg = await readProblemPackage(file)
        if ('error' in pkg) packageError.value = pkg.error
        else if (dirty.value) {
            pending.value = pkg
            replaceOpen.value = true
        } else fillFrom(pkg)
    } catch {
        packageError.value = `${file.name} can't be read. Choose it again.`
    } finally {
        reading.value = false
    }
}

// Whether a problem has this slug; undefined when that cannot be told.
const slugExists = async (slug: string): Promise<boolean | undefined> => {
    try {
        await ensureFreshSession()
        await problemService.getProblemBySlug(new AbortController().signal, slug)
        return true
    } catch (err) {
        return axios.isAxiosError(err) && err.response?.status === 404 ? false : undefined
    }
}

// No answer, or a proxy's status: the service may still have created the problem.
const isAmbiguous = (err: unknown) =>
    axios.isAxiosError(err) && (!err.response || [408, 502, 503, 504].includes(err.response.status))

// The plain create knows no sample flags, points or checker, so a problem that has them goes as a package.
const send = async (dto: CreateProblemPayload) => {
    if (!checker.value && !zip.value?.samples?.length && !Object.keys(zip.value?.points ?? {}).length) {
        const file = zip.value?.file ?? (await zipTypedCases(dto.problemSlug))
        return problemService.create(buildProblemFormData(dto, file))
    }
    const cases = zip.value ?? (await readTestCaseZip(await zipTypedCases(dto.problemSlug)))
    if ('error' in cases) throw new Error(cases.error)
    return problemService.importPackage(await buildProblemPackage(dto, cases, checker.value))
}

type Outcome = { result: 'created' } | { result: 'taken' } | { result: 'failed'; message: string }

// The slug is looked up first, so a taken one is told before the upload, and again when the answer is lost, so a
// problem the server did create is not reported as failed.
const createProblem = async (dto: CreateProblemPayload): Promise<Outcome> => {
    const before = await slugExists(dto.problemSlug)
    if (before) return { result: 'taken' }
    if (before === undefined)
        return { result: 'failed', message: 'Could not create the problem. Check your connection and try again.' }
    try {
        await send(dto)
        return { result: 'created' }
    } catch (err) {
        if (axios.isAxiosError(err) && err.response?.status === 409) return { result: 'taken' }
        if (isAmbiguous(err)) {
            const after = await slugExists(dto.problemSlug)
            if (after) return { result: 'created' }
            if (after === undefined)
                return { result: 'failed', message: 'The problem may have been created. Check the problems list before trying again.' }
        }
        return { result: 'failed', message: getErrorMessage(err, 'Could not create the problem.') }
    }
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
    let outcome: Outcome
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

        outcome = await createProblem(dto)
    } finally {
        submitting.value = false
    }
    if (outcome.result === 'created') {
        created.value = true
        triggerToast('Problem created', 'success')
        router.push({ name: 'AdminProblemDetail', params: { slug: payload.value.problemSlug.trim() } })
    } else if (outcome.result === 'taken') {
        triggerToast('This slug is taken', 'error')
        await showErrors({ problemSlug: PROBLEM_SLUG_TAKEN })
    } else triggerToast(outcome.message, 'error')
}
</script>
