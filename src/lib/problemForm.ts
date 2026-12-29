import type { ProblemFormValue } from '@/components/admin/problem/ProblemFormFields.vue'

export const PROBLEM_SLUG_RE = /^[a-zA-Z0-9-]+$/
export const PROBLEM_SLUG_RULE = 'Use letters, numbers and hyphens only.'
export const PROBLEM_SLUG_TAKEN = 'A problem with this slug already exists. Set a different slug.'

/** The slug a title suggests: "Tổng hai số" gives "tong-hai-so". Empty when the title has no letter or digit to keep. */
export function slugFromTitle(title: string): string {
    return title
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .replace(/[đĐ]/g, 'd') // a letter of its own: NFD leaves it whole
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
}

/** An "empty" rich-text editor still holds `<p></p>`, so tags are dropped first. */
export const isBlankText = (value?: string): boolean =>
    !value?.replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, ' ').trim()

/** What is missing or wrong, by field: the create and the edit form check the same rules. The slug is set on create only. */
export function validateProblemForm(p: ProblemFormValue, mode: 'create' | 'edit'): Record<string, string> {
    const e: Record<string, string> = {}
    if (!p.title.trim()) e.title = 'Title is required.'
    if (mode === 'create') {
        if (!p.problemSlug.trim()) e.problemSlug = 'Slug is required.'
        else if (!PROBLEM_SLUG_RE.test(p.problemSlug.trim())) e.problemSlug = PROBLEM_SLUG_RULE
    }
    if (!p.subject.trim()) e.subject = 'Subject is required.'
    if (!(Number(p.timeLimit) >= 1)) e.timeLimit = 'Must be at least 1 ms.'
    if (!(Number(p.memoryLimit) >= 1)) e.memoryLimit = 'Must be at least 1 MB.'
    if (!(Number(p.hardnessLevel) >= 1)) e.hardnessLevel = 'Choose a difficulty.'
    if (isBlankText(p.description)) e.description = 'Description is required.'
    if (isBlankText(p.inputDescription)) e.inputDescription = 'Input description is required.'
    if (isBlankText(p.outputDescription)) e.outputDescription = 'Output description is required.'
    if (!p.sampleInput.trim()) e.sampleInput = 'Sample input is required.'
    if (!p.sampleOutput.trim()) e.sampleOutput = 'Sample output is required.'
    return e
}

/** The toast over a form that was not sent. */
export const fieldsToFix = (errors: Record<string, string>): string => {
    const n = Object.keys(errors).length
    return n === 1 ? 'Fix 1 field to continue' : `Fix ${n} fields to continue`
}

/** Moves the keyboard to the first control marked invalid; the browser scrolls it into view. */
export function focusFirstInvalid(form: HTMLElement | null): void {
    const field = form?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]')
    if (!field) return
    // The painted inputs keep the real one in a shadow root.
    ;(field.shadowRoot?.querySelector<HTMLElement>('input') ?? field).focus()
}
