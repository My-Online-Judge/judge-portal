import { describe, expect, it } from 'vitest'
import { fieldsToFix, isBlankText, slugFromTitle, validateProblemForm } from '@/lib/problemForm'

const blank = {
    title: '', problemSlug: '', subject: '', description: '<p></p>', timeLimit: 0, memoryLimit: '', hardnessLevel: 1,
    inputDescription: '<p>&nbsp;</p>', outputDescription: '', sampleInput: ' ', sampleOutput: '', hint: '', status: 1, tags: [],
}

describe('problemForm', () => {
    it.each([
        ['Tổng hai số Đẹp', 'tong-hai-so-dep'],
        ['  A + B  ', 'a-b'],
        ['Đường đi ngắn nhất (phần 2)', 'duong-di-ngan-nhat-phan-2'],
        ['???', ''],
    ])('suggests a slug for %s', (title, slug) => {
        expect(slugFromTitle(title)).toBe(slug)
    })

    it('treats an empty editor as blank', () => {
        expect(isBlankText('<p></p>')).toBe(true)
        expect(isBlankText('<p>x</p>')).toBe(false)
        expect(isBlankText(undefined)).toBe(true)
    })

    it('names every missing field, the slug on create only', () => {
        const create = validateProblemForm(blank, 'create')
        expect(Object.keys(create)).toEqual([
            'title', 'problemSlug', 'subject', 'timeLimit', 'memoryLimit', 'description', 'inputDescription',
            'outputDescription', 'sampleInput', 'sampleOutput',
        ])
        expect(validateProblemForm(blank, 'edit')).not.toHaveProperty('problemSlug')
    })

    it('keeps a sample that looks like a tag', () => {
        expect(validateProblemForm({ ...blank, sampleInput: '<b>' }, 'edit')).not.toHaveProperty('sampleInput')
    })

    it('refuses a slug with a space', () => {
        expect(validateProblemForm({ ...blank, problemSlug: 'two sum' }, 'create').problemSlug).toContain('letters, numbers')
    })

    it('counts the fields to fix', () => {
        expect(fieldsToFix({ a: '' })).toBe('Fix 1 field to continue')
        expect(fieldsToFix({ a: '', b: '' })).toBe('Fix 2 fields to continue')
    })
})
