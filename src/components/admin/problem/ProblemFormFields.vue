<script lang="ts">
/**
 * Shared, presentational body of the problem form, used by both the create
 * page and the detail page's edit mode. It owns no service calls, no submit
 * button and no navigation; the hosting page validates, builds the payload
 * and drives the actions. Number fields carry `number | string` because the
 * DOM surfaces strings from `<input type="number">`; the page coerces on submit.
 */
export interface ProblemFormValue {
    title: string
    problemSlug: string
    subject: string
    description: string
    timeLimit: number | string
    memoryLimit: number | string
    hardnessLevel: number
    inputDescription: string
    outputDescription: string
    sampleInput: string
    sampleOutput: string
    hint: string
    status: number
    tags: string[]
}
</script>

<script setup lang="ts">
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import RichTextEditor from '@/components/admin/editor/RichTextEditor.vue'
import TagInput from '@/components/admin/problem/TagInput.vue'
import { Switch } from '@/components/ui/switch'
import problemService from '@/services/problemService'
import { PROBLEM_SLUG_RE, isBlankText, slugFromTitle } from '@/lib/problemForm'
import { SEED_TAG_VOCABULARY } from '@/lib/tags'
import { ChevronRight } from 'lucide-vue-next'
import { defineAsyncComponent, onMounted, onUnmounted, ref } from 'vue'

// Only the Preview shows it. Loaded on demand so KaTeX stays out of the chunk every page imports.
const RichContent = defineAsyncComponent(() => import('@/components/common/RichContent.vue'))

const props = defineProps<{
    modelValue: ProblemFormValue
    mode: 'create' | 'edit'
    errors?: Record<string, string>
}>()

const emit = defineEmits<{
    (e: 'update:modelValue', value: ProblemFormValue): void
    (e: 'update:errors', value: Record<string, string>): void
}>()

// The create page puts its test cases here, next to the samples they are often copied from.
defineSlots<{ 'after-samples'?: () => unknown }>()

// Emit a shallow-merged copy so the parent's v-model stays the source of truth.
const set = <K extends keyof ProblemFormValue>(key: K, value: ProblemFormValue[K]) => {
    emit('update:modelValue', { ...props.modelValue, [key]: value })
    clearErrors(key)
}

// A message goes away as soon as its field is edited; the next save checks again.
const clearErrors = (...keys: string[]) => {
    if (!props.errors || !keys.some((key) => props.errors?.[key])) return
    emit('update:errors', Object.fromEntries(Object.entries(props.errors).filter(([key]) => !keys.includes(key))))
}

// The slug follows the title until it is edited by hand, that is while it is still what the title suggests.
const setTitle = (title: string) => {
    const { title: before, problemSlug } = props.modelValue
    if (props.mode !== 'create' || problemSlug !== slugFromTitle(before)) return set('title', title)
    emit('update:modelValue', { ...props.modelValue, title, problemSlug: slugFromTitle(title) })
    clearErrors('title', 'problemSlug')
}

// Suggestions: the API vocabulary if non-empty, else the seed list.
const suggestions = ref<string[]>(SEED_TAG_VOCABULARY)
const tagsController = new AbortController()
onMounted(async () => {
    try {
        const res = await problemService.getTags(tagsController.signal)
        const list = (res.data?.data ?? []).map((t) => t.tag)
        if (list.length) suggestions.value = list
    } catch {
        // keep the seed vocabulary
    }
})
onUnmounted(() => tagsController.abort())

// Preview renders the statement fields as solvers see them (sanitised, with math) below their editors.
const preview = ref(false)

// Optional, so folded until asked for; a problem that has one opens with it.
const hintOpen = ref(!isBlankText(props.modelValue.hint))

const errorFor = (key: string) => props.errors?.[key]
// Marks a refused control and ties it to its message; `help` is the text it is described by otherwise.
const field = (key: string, help?: string) =>
    errorFor(key)
        ? { 'aria-invalid': true, 'aria-describedby': `pf-${key}-error` }
        : { 'aria-describedby': help }
const editorField = (key: string) => ({
    labelledby: `pf-${key}-label`,
    describedby: errorFor(key) && `pf-${key}-error`,
    invalid: !!errorFor(key),
})
</script>

<template>
    <!-- Wide: the statement on the left, the settings beside it. Narrow: one column, settings after the basics. -->
    <div class="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_18rem] xl:items-start">
        <!-- Basics -->
        <section class="min-w-0 manga-panel rounded-xl border border-border bg-card">
            <div class="border-b border-border px-5 py-3.5">
                <h3 class="text-base font-medium text-foreground">Basics</h3>
                <p class="mt-0.5 text-xs text-muted-foreground">What solvers see in the problem list.</p>
            </div>
            <div class="space-y-5 p-5 sm:p-6">
                <div class="space-y-1.5">
                    <Label for="pf-title">Title <span class="text-destructive-ink">*</span></Label>
                    <Input
                        id="pf-title"
                        :model-value="modelValue.title"
                        placeholder="Two Sum"
                        v-bind="field('title')"
                        @update:model-value="(v) => setTitle(String(v))"
                    />
                    <p v-if="errorFor('title')" id="pf-title-error" class="text-xs text-destructive-ink">{{ errorFor('title') }}</p>
                </div>
                <div v-if="mode === 'create'" class="space-y-1.5">
                    <Label for="pf-slug">Slug <span class="text-destructive-ink">*</span></Label>
                    <Input
                        id="pf-slug"
                        :model-value="modelValue.problemSlug"
                        placeholder="two-sum"
                        :pattern="PROBLEM_SLUG_RE.source"
                        class="font-mono"
                        v-bind="field('problemSlug', 'pf-slug-help')"
                        @update:model-value="(v) => set('problemSlug', String(v))"
                    />
                    <p v-if="errorFor('problemSlug')" id="pf-problemSlug-error" class="text-xs text-destructive-ink">{{ errorFor('problemSlug') }}</p>
                    <p v-else id="pf-slug-help" class="text-xs break-all text-muted-foreground">
                        Page address: <span class="font-mono">/problems/{{ modelValue.problemSlug || 'two-sum' }}</span>. Can't be changed later.
                    </p>
                </div>
                <div class="space-y-1.5">
                    <Label for="pf-subject">Subject <span class="text-destructive-ink">*</span></Label>
                    <Input
                        id="pf-subject"
                        :model-value="modelValue.subject"
                        placeholder="A short one-line summary of the problem."
                        v-bind="field('subject')"
                        @update:model-value="(v) => set('subject', String(v))"
                    />
                    <p v-if="errorFor('subject')" id="pf-subject-error" class="text-xs text-destructive-ink">{{ errorFor('subject') }}</p>
                </div>
            </div>
        </section>

        <!-- Settings -->
        <section class="min-w-0 manga-panel rounded-xl border border-border bg-card xl:sticky xl:top-6 xl:col-start-2 xl:row-span-2 xl:row-start-1">
            <div class="border-b border-border px-5 py-3.5">
                <h3 class="text-base font-medium text-foreground">Settings</h3>
                <p class="mt-0.5 text-xs text-muted-foreground">Limits, difficulty and who can see it.</p>
            </div>
            <div class="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 sm:p-6 xl:grid-cols-1 xl:p-5">
                <div class="space-y-1.5">
                    <Label for="pf-time">Time limit (ms) <span class="text-destructive-ink">*</span></Label>
                    <Input
                        id="pf-time"
                        :model-value="modelValue.timeLimit"
                        type="number"
                        min="1"
                        class="font-mono"
                        v-bind="field('timeLimit')"
                        @update:model-value="(v) => set('timeLimit', v)"
                    />
                    <p v-if="errorFor('timeLimit')" id="pf-timeLimit-error" class="text-xs text-destructive-ink">{{ errorFor('timeLimit') }}</p>
                </div>
                <div class="space-y-1.5">
                    <Label for="pf-memory">Memory limit (MB) <span class="text-destructive-ink">*</span></Label>
                    <Input
                        id="pf-memory"
                        :model-value="modelValue.memoryLimit"
                        type="number"
                        min="1"
                        class="font-mono"
                        v-bind="field('memoryLimit')"
                        @update:model-value="(v) => set('memoryLimit', v)"
                    />
                    <p v-if="errorFor('memoryLimit')" id="pf-memoryLimit-error" class="text-xs text-destructive-ink">{{ errorFor('memoryLimit') }}</p>
                </div>
                <div class="space-y-1.5">
                    <Label for="pf-difficulty">Difficulty <span class="text-destructive-ink">*</span></Label>
                    <Select
                        :model-value="String(modelValue.hardnessLevel)"
                        @update:model-value="(v) => set('hardnessLevel', Number(v))"
                    >
                        <SelectTrigger id="pf-difficulty" class="w-full" v-bind="field('hardnessLevel')">
                            <SelectValue placeholder="Select difficulty" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="1">Easy</SelectItem>
                            <SelectItem value="2">Medium</SelectItem>
                            <SelectItem value="3">Hard</SelectItem>
                        </SelectContent>
                    </Select>
                    <p v-if="errorFor('hardnessLevel')" id="pf-hardnessLevel-error" class="text-xs text-destructive-ink">{{ errorFor('hardnessLevel') }}</p>
                </div>
                <div class="space-y-1.5">
                    <Label for="pf-status">Status</Label>
                    <Select
                        :model-value="String(modelValue.status)"
                        @update:model-value="(v) => set('status', Number(v))"
                    >
                        <SelectTrigger id="pf-status" class="w-full" v-bind="field('status', 'pf-status-help')">
                            <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="1">Active</SelectItem>
                            <SelectItem value="0">Inactive</SelectItem>
                        </SelectContent>
                    </Select>
                    <p id="pf-status-help" class="text-xs text-muted-foreground">
                        {{ modelValue.status === 1 ? 'Everyone sees it as soon as you save.' : 'Hidden from the problem list.' }}
                    </p>
                </div>
                <div class="space-y-1.5 sm:col-span-2 xl:col-span-1">
                    <Label as="span">Tags</Label>
                    <TagInput
                        :model-value="modelValue.tags"
                        :suggestions="suggestions"
                        @update:model-value="(v) => set('tags', v)"
                    />
                    <p class="text-xs text-muted-foreground">Up to 10. Press Enter or comma to add.</p>
                </div>
            </div>
        </section>

        <div class="flex min-w-0 flex-col gap-6 xl:col-start-1">
            <!-- Statement -->
            <section class="min-w-0 manga-panel rounded-xl border border-border bg-card">
                <div class="flex items-start justify-between gap-4 border-b border-border px-5 py-3.5">
                    <div>
                        <h3 class="text-base font-medium text-foreground">Statement</h3>
                        <p class="mt-0.5 text-xs text-muted-foreground">
                            The full problem statement, shown to solvers. Write math as $x^2$ or $$x^2$$.
                        </p>
                    </div>
                    <label class="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
                        Preview
                        <Switch v-model="preview" aria-label="Preview statement" />
                    </label>
                </div>
                <div class="min-w-0 space-y-6 p-5 sm:p-6">
                    <div class="space-y-1.5">
                        <Label id="pf-description-label" as="span">Description <span class="text-destructive-ink">*</span></Label>
                        <RichTextEditor
                            :model-value="modelValue.description"
                            placeholder="Describe the problem. Use headings, lists and code blocks as needed."
                            v-bind="editorField('description')"
                            @update:model-value="(v) => set('description', v)"
                        />
                        <RichContent v-if="preview" :html="modelValue.description" class="border-l-2 border-rule-2 pl-4" />
                        <p v-if="errorFor('description')" id="pf-description-error" class="text-xs text-destructive-ink">{{ errorFor('description') }}</p>
                    </div>
                    <div class="space-y-1.5">
                        <Label id="pf-inputDescription-label" as="span">Input description <span class="text-destructive-ink">*</span></Label>
                        <RichTextEditor
                            :model-value="modelValue.inputDescription"
                            placeholder="Describe the input format."
                            v-bind="editorField('inputDescription')"
                            @update:model-value="(v) => set('inputDescription', v)"
                        />
                        <RichContent v-if="preview" :html="modelValue.inputDescription" class="border-l-2 border-rule-2 pl-4" />
                        <p v-if="errorFor('inputDescription')" id="pf-inputDescription-error" class="text-xs text-destructive-ink">{{ errorFor('inputDescription') }}</p>
                    </div>
                    <div class="space-y-1.5">
                        <Label id="pf-outputDescription-label" as="span">Output description <span class="text-destructive-ink">*</span></Label>
                        <RichTextEditor
                            :model-value="modelValue.outputDescription"
                            placeholder="Describe the expected output."
                            v-bind="editorField('outputDescription')"
                            @update:model-value="(v) => set('outputDescription', v)"
                        />
                        <RichContent v-if="preview" :html="modelValue.outputDescription" class="border-l-2 border-rule-2 pl-4" />
                        <p v-if="errorFor('outputDescription')" id="pf-outputDescription-error" class="text-xs text-destructive-ink">{{ errorFor('outputDescription') }}</p>
                    </div>
                </div>
            </section>

            <!-- Samples -->
            <section class="min-w-0 manga-panel rounded-xl border border-border bg-card">
                <div class="border-b border-border px-5 py-3.5">
                    <h3 class="text-base font-medium text-foreground">Samples</h3>
                    <p class="mt-0.5 text-xs text-muted-foreground">The example shown with the statement.</p>
                </div>
                <div class="grid min-w-0 grid-cols-1 gap-5 p-5 sm:grid-cols-2 sm:p-6">
                    <div class="space-y-1.5">
                        <Label for="pf-sample-in">Sample input <span class="text-destructive-ink">*</span></Label>
                        <Textarea
                            id="pf-sample-in"
                            rows="4"
                            class="font-mono"
                            placeholder="2 7 11 15"
                            :model-value="modelValue.sampleInput"
                            v-bind="field('sampleInput')"
                            @update:model-value="(v) => set('sampleInput', String(v))"
                        />
                        <p v-if="errorFor('sampleInput')" id="pf-sampleInput-error" class="text-xs text-destructive-ink">{{ errorFor('sampleInput') }}</p>
                    </div>
                    <div class="space-y-1.5">
                        <Label for="pf-sample-out">Sample output <span class="text-destructive-ink">*</span></Label>
                        <Textarea
                            id="pf-sample-out"
                            rows="4"
                            class="font-mono"
                            placeholder="0 1"
                            :model-value="modelValue.sampleOutput"
                            v-bind="field('sampleOutput')"
                            @update:model-value="(v) => set('sampleOutput', String(v))"
                        />
                        <p v-if="errorFor('sampleOutput')" id="pf-sampleOutput-error" class="text-xs text-destructive-ink">{{ errorFor('sampleOutput') }}</p>
                    </div>
                </div>
            </section>

            <slot name="after-samples" />

            <!-- Hint -->
            <details class="group min-w-0 manga-panel rounded-xl border border-border bg-card" :open="hintOpen" @toggle="hintOpen = ($event.target as HTMLDetailsElement).open">
                <summary
                    class="flex cursor-pointer list-none items-center gap-2 rounded-xl px-5 py-3.5 text-base font-medium text-foreground outline-none select-none hover:bg-accent/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden"
                >
                    <ChevronRight class="size-4 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
                    <span id="pf-hint-label">Hint</span>
                    <span class="text-xs font-normal text-muted-foreground">Optional</span>
                </summary>
                <div class="space-y-1.5 border-t border-border p-5 sm:p-6">
                    <RichTextEditor
                        :model-value="modelValue.hint"
                        placeholder="A gentle nudge toward the intended approach."
                        v-bind="editorField('hint')"
                        @update:model-value="(v) => set('hint', v)"
                    />
                    <RichContent v-if="preview" :html="modelValue.hint" class="border-l-2 border-rule-2 pl-4" />
                </div>
            </details>
        </div>
    </div>
</template>
