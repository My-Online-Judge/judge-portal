// @vitest-environment jsdom
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { readProblemPackage, type ProblemPackage } from '@/lib/problemPackage'

// A full Polygon package written by hand: the layout and the attributes of a real one.
interface Parts {
    judging?: string
    tests?: string
    groups?: string
    statements?: string[]
    assets?: string
    limits?: string
    files?: Record<string, string | null>
}
const CHECKER = '<checker name="std::ncmp.cpp" type="testlib"><source path="files/check.cpp" type="cpp.g++17"/></checker>'
const html = (body: string) => `<HTML><BODY><DIV class="problem-statement"><DIV class="header"><DIV class="title">T</DIV></DIV>${body}</DIV></BODY></HTML>`
const LEGEND = '<DIV class="legend"><P>Legend</P></DIV>'
const polygon = async (p: Parts = {}, folder = '') => {
    const statements = p.statements ?? ['english']
    const files: Record<string, string | null> = {
        'problem.xml': `<?xml version="1.0" encoding="utf-8" standalone="no"?>
<problem revision="7" short-name="two-sum" url="https://polygon.codeforces.com/x/y/two-sum">
  <names><name language="english" value="Two Sum"/><name language="vietnamese" value="Tổng hai số"/></names>
  <statements>${statements.map((l) => `<statement charset="UTF-8" language="${l}" mathjax="true" path="statements/.html/${l}/problem.html" type="text/html"/>`).join('')}</statements>
  <judging ${p.judging ?? 'input-file="" output-file=""'}><testset name="tests">
    ${p.limits ?? '<time-limit>5000</time-limit><memory-limit>268435456</memory-limit>'}
    <test-count>2</test-count><input-path-pattern>tests/%02d</input-path-pattern><answer-path-pattern>tests/%02d.a</answer-path-pattern>
    <tests>${p.tests ?? '<test method="manual" sample="true"/><test cmd="gen 1" method="generated"/>'}</tests>${p.groups ?? ''}
  </testset></judging>
  <assets>${p.assets ?? CHECKER}</assets>
  <tags><tag value="binary search"/><tag value="dp"/><tag value="dp"/></tags>
</problem>`,
        'problem.tex': 'x',
        'statements/english/problem.tex': 'x', // the same name in another folder, as in every real package
        'files/check.cpp': '#include "testlib.h"',
        'tests/01': '1 2\r\n',
        'tests/01.a': '3\r\n',
        'tests/02': '5 6\n',
        'tests/02.a': '11\n',
        ...Object.fromEntries(statements.map((l) => [`statements/.html/${l}/problem.html`, html(LEGEND.replace('Legend', `Legend ${l}`))])),
        ...p.files,
    }
    const zip = new JSZip()
    for (const [name, content] of Object.entries(files)) if (content !== null) zip.file(folder + name, content)
    return new File([await zip.generateAsync({ type: 'arraybuffer' })], 'two-sum-7.zip')
}
const read = async (p?: Parts, folder?: string) => (await readProblemPackage(await polygon(p, folder))) as ProblemPackage
const statement = (body: string) => ({ files: { 'statements/.html/english/problem.html': html(body) } })
const test = (attributes: string) => `<test method="manual" ${attributes}/>`

describe('readProblemPackage, for a Polygon package', () => {
    it('fills the form and leaves the subject and the difficulty for the admin', async () => {
        const pkg = await read(statement(`${LEGEND}
            <DIV class="input-specification"><DIV class="section-title">Input</DIV><P>Two integers.</P></DIV>
            <DIV class="output-specification"><DIV class="section-title">Output</DIV><P>The sum.</P></DIV>
            <DIV class="scoring"><DIV class="section-title">Scoring</DIV><P>Two subtasks.</P></DIV>
            <DIV class="note"><DIV class="section-title">Note</DIV><P>Add them.</P></DIV>`))

        expect(pkg.problem).toMatchObject({
            title: 'Two Sum', problemSlug: 'two-sum', subject: '', hardnessLevel: 0, timeLimit: 5000, memoryLimit: 256,
            description: '<p>Legend</p><h3>Scoring</h3><p>Two subtasks.</p>',
            inputDescription: '<p>Two integers.</p>', outputDescription: '<p>The sum.</p>', hint: '<p>Add them.</p>',
            sampleInput: '1 2\n', sampleOutput: '3\n', tags: ['binary-search', 'dp'],
        })
        expect(new TextDecoder().decode(pkg.checker!)).toBe('#include "testlib.h"')
        expect(pkg.notes).toEqual([])
    })

    it('takes every test with its answer, with line feeds only, and no points', async () => {
        const { zip } = await read()
        expect(zip).toMatchObject({ cases: ['1', '2'], samples: ['1'], ignored: [], points: {} })
        const sent = await JSZip.loadAsync(await zip.file.arrayBuffer())
        expect(await sent.file('1.in')!.async('string')).toBe('1 2\n')
        expect(await sent.file('2.out')!.async('string')).toBe('11\n')
    })

    it('reads a package that was zipped again inside a folder', async () => {
        expect((await read({}, 'two-sum/')).problem).toMatchObject({ title: 'Two Sum', description: '<p>Legend english</p>' })
    })

    it('converts limits, with memory rounded up to a whole MB', async () => {
        const { problem } = await read({ limits: '<time-limit>1500</time-limit><memory-limit>1048577</memory-limit>' })
        expect(problem).toMatchObject({ timeLimit: 1500, memoryLimit: 2 })
    })

    it.each([
        [['russian', 'english', 'vietnamese'], 'Tổng hai số', 'vietnamese'],
        [['russian', 'english'], 'Two Sum', 'english'],
        [['russian', 'polish'], 'Two Sum', 'russian'],
    ])('picks a statement among %j', async (statements, title, picked) => {
        expect((await read({ statements })).problem).toMatchObject({ title, description: `<p>Legend ${picked}</p>` })
    })

    it('leaves the statement to the form when the package has none', async () => {
        const pkg = await read({ statements: [] })
        expect(pkg.problem).toMatchObject({ title: 'Two Sum', description: '', inputDescription: '', sampleInput: '1 2\n' })
        expect(pkg.notes).toEqual([expect.stringContaining('no HTML statement')])
    })

    it('puts the examples after the first one in the hint, before the note', async () => {
        const pkg = await read({
            tests: test('sample="true"') + test('sample="true"'),
            files: { ...statement('<DIV class="note"><P>See example 2.</P></DIV>').files, 'tests/02': '5 < 6\n' },
        })
        expect(pkg.zip.samples).toEqual(['1', '2'])
        expect(pkg.problem.hint).toBe('<h3>Example 2</h3><p>Input</p><pre>5 &lt; 6\n</pre><p>Output</p><pre>11\n</pre><p>See example 2.</p>')
    })

    it('converts formulas and keeps a plain dollar sign plain', async () => {
        const { problem } = await read(statement(
            '<DIV class="legend"><P>$$$a &lt; b$$$ costs 5$ or $$$$$$ x^2 $$$$$$</P><PRE class="verbatim">$$$raw$$$ 5$</PRE></DIV>'))
        expect(problem.description).toBe('<p>$a &lt; b$ costs 5\\$ or $$x^2$$</p><pre class="verbatim">$$$raw$$$ 5$</pre>')
    })

    it('keeps bold, italic and monospace text', async () => {
        const { problem } = await read(statement(`<DIV class="legend"><SPAN class="tex-font-style-bf">not <SPAN class="tex-font-style-it">one</SPAN></SPAN>
            <SPAN class="tex-font-style-tt">YES</SPAN> <SPAN class="tex-font-style-tt">$$$n$$$</SPAN></DIV>`))
        expect(problem.description).toContain('<strong>not <em>one</em></strong>')
        expect(problem.description).toContain('<code>YES</code>')
        expect(problem.description).toContain('>$n$</span>')
    })

    it('embeds the images and says which one is missing', async () => {
        const body = statement('<DIV class="legend"><IMG class="tex-graphics" src="a.png" width="302px"><IMG src="gone.png"></DIV>')
        const pkg = await read({ files: { ...body.files, 'statements/.html/english/a.png': 'abc' } })
        expect(pkg.problem.description).toContain('src="data:image/png;base64,YWJj"')
        expect(pkg.problem.description).not.toContain('gone.png')
        expect(pkg.notes).toEqual([expect.stringContaining('gone.png')])
    })

    it('sanitises the statement', async () => {
        const { problem } = await read(statement('<DIV class="legend"><P>x<SCRIPT>alert(1)</SCRIPT><IMG src="https://a.b/c.png" onerror="alert(1)"></P></DIV>'))
        expect(problem.description).not.toMatch(/script|onerror|alert/)
        expect(problem.description).toContain('https://a.b/c.png')
    })

    describe('points', () => {
        const group = (name: string, policy: string, points?: string, inner = '') =>
            `<group name="${name}" points-policy="${policy}" ${points === undefined ? '' : `points="${points}"`}>${inner}</group>`
        const tests = (...groups: [string, string][]) => groups.map(([name, points]) => test(`group="${name}" points="${points}"`)).join('')
        const files = Object.fromEntries(['03', '04', '05'].flatMap((n) => [[`tests/${n}`, 'x'], [`tests/${n}.a`, 'y']]))

        it('maps groups to subtasks: all or nothing per group, or each test on its own', async () => {
            const pkg = await read({
                files,
                tests: tests(['0', '0.0'], ['1', '0.0'], ['1', '30.0'], ['2', '45.0'], ['2', '25.0']),
                groups: `<groups>${group('0', 'complete-group', '0.0')}${group('1', 'complete-group', '30.0')}${group('2', 'each-test', '70.0')}</groups>`,
            })
            expect(pkg.zip.points).toEqual({
                1: { points: 0, subtask: null },
                2: { points: 30, subtask: 1 }, 3: { points: 0, subtask: 1 },
                4: { points: 45, subtask: null }, 5: { points: 25, subtask: null },
            })
            expect(pkg.notes).toEqual([])
        })

        it('numbers the subtasks in order when a group has a name, and adds up points the group does not state', async () => {
            const pkg = await read({
                tests: tests(['small', '40'], ['large', '60']),
                groups: `<groups>${group('small', 'complete-group')}${group('large', 'complete-group')}</groups>`,
            })
            expect(pkg.zip.points).toEqual({ 1: { points: 40, subtask: 1 }, 2: { points: 60, subtask: 2 } })
        })

        it.each(['7.5', '1001', '-1', 'many'])('drops points it cannot keep: %s', async (points) => {
            const pkg = await read({ tests: tests(['1', points], ['1', '10']) })
            expect(pkg.zip.points).toEqual({})
            expect(pkg.notes).toEqual([expect.stringContaining('whole points')])
        })

        it('notes what it leaves out: dependencies between groups, and files instead of standard input', async () => {
            const pkg = await read({
                judging: 'input-file="sum.inp" output-file="sum.out"',
                tests: tests(['1', '40'], ['2', '60']),
                groups: `<groups>${group('1', 'complete-group', '40')}${group('2', 'complete-group', '60', '<dependencies><dependency group="1"/></dependencies>')}</groups>`,
            })
            expect(pkg.notes).toEqual([expect.stringContaining('sum.inp'), expect.stringContaining('depend')])
        })
    })

    it.each<[string, Parts, string]>([
        ['asks for the full package when the tests are not generated', { files: { 'tests/02': null, 'tests/02.a': null } }, 'full package'],
        ['asks for the full package when an answer is missing', { files: { 'tests/02.a': null } }, 'full package'],
        ['refuses an interactive problem', { assets: `${CHECKER}<interactor><source path="files/i.cpp" type="cpp.g++17"/></interactor>` }, 'interactive'],
        ['refuses a checker it cannot run', { assets: '<checker><source path="files/check.py" type="python.3"/></checker>' }, 'C++ checkers only'],
        ['refuses a checker that is not in the package', { files: { 'files/check.cpp': null } }, 'checker'],
        ['refuses a broken problem.xml', { files: { 'problem.xml': '<problem><names>' } }, "can't be read"],
        ['refuses a package without tests', { tests: '' }, 'no tests'],
    ])('%s', async (_name, parts, message) => {
        expect(await readProblemPackage(await polygon(parts))).toEqual({ error: expect.stringContaining(message) })
    })

    it('compares outputs when the package has no checker', async () => {
        expect((await read({ assets: '' })).checker).toBeNull()
    })
})
