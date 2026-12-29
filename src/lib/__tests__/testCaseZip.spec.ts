// @vitest-environment jsdom
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { PREVIEW_BYTES, previewTestCases, readTestCaseZip, type TestCaseZip } from '@/lib/testCaseZip'

const zipOf = async (names: string[], file = 'cases.zip') => {
    const zip = new JSZip()
    names.forEach((n) => zip.file(n, 'x'))
    return new File([await zip.generateAsync({ type: 'arraybuffer' })], file)
}
const read = async (names: string[]) => (await readTestCaseZip(await zipOf(names))) as TestCaseZip & { error?: string }

describe('readTestCaseZip', () => {
    it('pairs files by name, in folders too, in number order', async () => {
        const zip = await read(['tests/10.in', 'tests/10.out', '2.in', '2.out'])
        expect(zip.cases).toEqual(['2', '10'])
        expect(zip.ignored).toEqual([])
    })

    it('names the files without a partner', async () => {
        const zip = await read(['1.in', '1.out', '2.in', 'notes.txt'])
        expect(zip.cases).toEqual(['1'])
        expect(zip.ignored).toEqual(['2.in', 'notes.txt'])
    })

    it('sends the chosen file untouched when it has nothing to drop', async () => {
        const file = await zipOf(['1.in', '1.out'])
        expect(((await readTestCaseZip(file)) as TestCaseZip).file).toBe(file)
    })

    it('drops the copies macOS adds, which would become cases of their own', async () => {
        const zip = await read(['1.in', '1.out', '__MACOSX/._1.in', '__MACOSX/._1.out', '.DS_Store'])
        expect(zip.cases).toEqual(['1'])
        expect(zip.ignored).toEqual([])
        const sent = await JSZip.loadAsync(await zip.file.arrayBuffer())
        expect(Object.values(sent.files).filter((f) => !f.dir).map((f) => f.name).sort()).toEqual(['1.in', '1.out'])
    })

    it.each([
        ['no pair', ['1.in', '2.out'], 'no pair such as'],
        ['the same name in two folders', ['a/1.in', 'b/1.in', 'a/1.out'], '1.in twice'],
        ['too many files', Array.from({ length: 1001 }, (_, i) => `${i}.in`), 'more than 1000 files'],
    ])('refuses a zip with %s', async (_name, names, message) => {
        expect((await read(names)).error).toContain(message)
    })

    it('refuses a file that is not a zip, or too large', async () => {
        expect(await readTestCaseZip(new File(['x'], 'a.rar'))).toEqual({ error: "a.rar isn't a .zip." })
        expect(await readTestCaseZip(new File(['x'], 'a.zip'))).toHaveProperty('error', expect.stringContaining("can't be read"))
        const big = new File(['x'], 'big.zip')
        Object.defineProperty(big, 'size', { value: 51 * 1024 * 1024 })
        expect(await readTestCaseZip(big)).toEqual({ error: 'big.zip is larger than 50 MB.' })
    })
})

describe('previewTestCases', () => {
    it('gives the start and the full size of each file, in the order of the cases', async () => {
        const zip = new JSZip()
        zip.file('tests/2.in', 'a'.repeat(PREVIEW_BYTES + 5)).file('tests/2.out', '').file('1.in', '5 5').file('1.out', '3')
        const read = (await readTestCaseZip(new File([await zip.generateAsync({ type: 'arraybuffer' })], 'a.zip'))) as TestCaseZip
        const rows = []
        for await (const row of previewTestCases(read)) rows.push(row)
        expect(rows).toEqual([
            { name: '1', input: { text: '5 5', size: 3 }, output: { text: '3', size: 1 } },
            { name: '2', input: { text: 'a'.repeat(PREVIEW_BYTES), size: PREVIEW_BYTES + 5 }, output: { text: '', size: 0 } },
        ])
    })
})
