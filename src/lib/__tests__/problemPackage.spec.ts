// @vitest-environment jsdom
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { buildProblemPackage, readProblemPackage, type ProblemPackage } from '@/lib/problemPackage'
import type { CreateProblemPayload } from '@/types/problem'

const packageOf = async (json: string | null, names = ['testcases/1.in', 'testcases/1.out']) => {
    const zip = new JSZip()
    if (json !== null) zip.file('problem.json', json)
    names.forEach((n) => zip.file(n, n))
    return new File([await zip.generateAsync({ type: 'arraybuffer' })], 'p.zip')
}
const valid = (problem: object, samples?: unknown) => JSON.stringify({ schemaVersion: 1, problem, samples })
const read = async (json: string, names?: string[]) => (await readProblemPackage(await packageOf(json, names))) as ProblemPackage

describe('readProblemPackage', () => {
    it.each([
        ['no problem.json', null, 'has no problem.json'],
        ['broken JSON', '{', "can't be read"],
        ['no problem in it', '{"schemaVersion":1}', "can't be read"],
        ['another version', '{"schemaVersion":2,"problem":{}}', "version this judge doesn't support"],
    ])('refuses a package with %s', async (_name, json, message) => {
        expect(await readProblemPackage(await packageOf(json))).toEqual({ error: expect.stringContaining(message) })
    })

    it('refuses a package without test cases', async () => {
        expect(await readProblemPackage(await packageOf(valid({}), []))).toHaveProperty('error')
    })

    it('leaves what is missing or of another type empty, for the form to ask', async () => {
        const { problem } = await read(valid({ title: 'Tổng hai số', timeLimit: 'fast', hardnessLevel: 9, tags: 'dp', hint: 5 }))
        expect(problem).toMatchObject({
            title: 'Tổng hai số', problemSlug: 'tong-hai-so', subject: '', timeLimit: '', memoryLimit: '', hardnessLevel: 0,
            hint: '', tags: [], status: 1,
        })
    })

    it.each([[1, 1], ['1', 1], ['ACTIVE', 1], [0, 0], ['INACTIVE', 0], ['DELETED', 0]])('reads status %s as %s', async (status, expected) => {
        expect((await read(valid({ status }))).problem.status).toBe(expected)
    })

    it('does not list its own files as unused', async () => {
        const pkg = await read(valid({}, ['1', 'gone']), ['1.in', '1.out', 'spj.cpp', 'notes.txt'])
        expect(pkg.zip.ignored).toEqual(['notes.txt'])
        expect(pkg.zip.samples).toEqual(['1'])
        expect(new TextDecoder().decode(pkg.checker!)).toBe('spj.cpp')
    })
})

describe('buildProblemPackage', () => {
    it('keeps the points of each test case, under its new name when the cases are numbered', async () => {
        const json = JSON.stringify({
            schemaVersion: 1, problem: {}, points: { 'case b': { points: 60, subtask: 1 }, a: { points: 40 }, gone: { points: 9 } },
        })
        const pkg = await read(json, ['a.in', 'a.out', 'case b.in', 'case b.out'])
        const file = await buildProblemPackage({ problemSlug: 's' } as CreateProblemPayload, pkg.zip, null)
        const sent = await JSZip.loadAsync(await file.arrayBuffer())
        expect(JSON.parse(await sent.file('problem.json')!.async('string')).points)
            .toEqual({ 1: { points: 40 }, 2: { points: 60, subtask: 1 } })
    })

    it('numbers the cases when the import would skip a name, and moves the sample flag along', async () => {
        const pkg = await read(valid({}, ['case b']), ['a.in', 'a.out', 'case b.in', 'case b.out'])
        const file = await buildProblemPackage({ problemSlug: 's' } as CreateProblemPayload, pkg.zip, null)
        const sent = await JSZip.loadAsync(await file.arrayBuffer())
        expect(await sent.file('testcases/2.in')!.async('string')).toBe('case b.in')
        expect(JSON.parse(await sent.file('problem.json')!.async('string')).samples).toEqual(['2'])
        expect(sent.file('spj.cpp')).toBeNull()
    })
})
