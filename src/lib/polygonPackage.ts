import JSZip from 'jszip'
import { slugFromTitle } from '@/lib/problemForm'
import { sanitizeHtml } from '@/lib/sanitize'
import { MAX_TAG_LENGTH, MAX_TAGS } from '@/lib/tags'
import { baseName, readTestCaseZip, type TestCaseZip } from '@/lib/testCaseZip'

// The full package of Polygon (polygon.codeforces.com), where Codeforces problems are written.
const PROBLEM_XML = 'problem.xml'
// Statement sources, solutions and the rest are dropped, so the package may be larger than what is uploaded.
const MAX_PACKAGE_BYTES = 200 * 1024 * 1024
const PREFERRED_LANGUAGES = ['vietnamese', 'english']

export interface PolygonPackage {
    /** The fields of a problem.json: what Polygon does not know is left out. */
    problem: Record<string, unknown>
    zip: TestCaseZip
    checker: Uint8Array | null
    /** What the admin has to look at, because the package says something this judge can't keep. */
    notes: string[]
}

async function openPolygon(file: File): Promise<{ root: JSZip; xml: JSZip.JSZipObject } | null> {
    if (file.size > MAX_PACKAGE_BYTES) return null
    try {
        const zip = await JSZip.loadAsync(file)
        const xml = Object.values(zip.files).find((f) => !f.dir && baseName(f.name) === PROBLEM_XML)
        const root = xml && zip.folder(xml.name.slice(0, -PROBLEM_XML.length))
        return root ? { root, xml } : null
    } catch {
        return null // not a zip: readTestCaseZip says so
    }
}

const textOf = (parent: Element, selector: string) => parent.querySelector(selector)?.textContent.trim() ?? ''

// Polygon writes paths as C formats: tests/%02d, tests/%02d.a
const pathOf = (pattern: string, n: number) => pattern.replace(/%0?(\d*)d/, (_, width) => String(n).padStart(Number(width), '0'))

// A package made on Windows ends its lines with CRLF, which a program reading whole lines would see.
const withLineFeeds = (bytes: Uint8Array) => (bytes.includes(13) ? bytes.filter((b, i) => b !== 13 || bytes[i + 1] !== 10) : bytes)

interface CasePoints {
    points: number
    subtask: number | null
}

/** Points by test. Empty when the problem has none, null when it has points this judge can't hold. */
function readPoints(testset: Element): Record<string, CasePoints> | null {
    const tests = [...testset.querySelectorAll('tests > test')]
    const cases = tests.map((test): CasePoints => ({ points: Number(test.getAttribute('points') ?? 0), subtask: null }))
    const groups = [...testset.querySelectorAll('groups > group[points-policy="complete-group"]')].map((group) => {
        const name = group.getAttribute('name') ?? ''
        const members = cases.filter((_, i) => tests[i]?.getAttribute('group') === name)
        const sum = members.reduce((total, member) => total + member.points, 0)
        return { name, members, points: Number(group.getAttribute('points') ?? sum) }
    })
    // A group worth nothing, such as the samples, needs no subtask: then groups "0", "1", "2" keep their numbers.
    const paid = groups.filter((group) => group.points !== 0)
    const keepNumbers = paid.every((group) => /^([1-9]\d?|100)$/.test(group.name))
    for (const { members, points } of groups) members.forEach((member, i) => (member.points = i === 0 ? points : 0))
    paid.forEach(({ name, members }, i) => members.forEach((member) => (member.subtask = keepNumbers ? Number(name) : i + 1)))

    if (cases.every((c) => c.points === 0)) return {}
    if (!cases.every((c) => Number.isInteger(c.points) && c.points >= 0 && c.points <= 1000)) return null
    return Object.fromEntries(cases.map((c, i) => [String(i + 1), c]))
}

const IMAGE_TYPES: Record<string, string> = {
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', bmp: 'image/bmp',
}

// The judge has no place for the files of a statement, so its images go inside it.
async function embedImages(doc: Document, folder: JSZip, notes: string[]) {
    for (const image of doc.querySelectorAll('img')) {
        const src = image.getAttribute('src') ?? ''
        if (/^(https?|data):/i.test(src)) continue
        const type = IMAGE_TYPES[src.split('.').pop()?.toLowerCase() ?? '']
        const data = type && (await folder.file(src)?.async('base64'))
        if (data) image.setAttribute('src', `data:${type};base64,${data}`)
        else {
            notes.push(`The image ${src || 'without a name'} of the statement is missing.`)
            image.remove()
        }
    }
}

// Polygon marks these with classes, and only its own stylesheet gives them a look.
const STYLED_TAGS: Record<string, string> = {
    'tex-font-style-bf': 'strong', 'tex-font-style-it': 'em', 'tex-font-style-sl': 'em', 'tex-font-style-tt': 'code',
    'tex-font-style-underline': 'u', 'tex-font-style-striked': 's',
}

function restyle(doc: Document) {
    for (const [className, tag] of Object.entries(STYLED_TAGS)) {
        for (const span of doc.querySelectorAll(`span.${className}`)) {
            if (tag === 'code' && span.textContent.includes('$$$')) continue // no formula is shown inside <code>
            const styled = doc.createElement(tag)
            styled.append(...span.childNodes)
            span.replaceWith(styled)
        }
    }
}

// Polygon writes $$$x$$$ and $$$$$$x$$$$$$ where math.ts reads $x$ and $$x$$, and a lone $ is a dollar sign.
function convertFormulas(doc: Document) {
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.parentElement?.closest('code, pre')) continue
        node.nodeValue = (node.nodeValue ?? '').replace(
            /\${6}([\s\S]+?)\${6}|\${3}([\s\S]+?)\${3}|\$/g,
            (_, display?: string, inline?: string) => {
                if (display) return `$$${display.trim()}$$`
                return inline ? `$${inline.trim()}$` : '\\$'
            },
        )
    }
}

async function readStatement(root: JSZip, path: string, notes: string[]) {
    const source = (await root.file(path)?.async('string')) ?? ''
    const doc = new DOMParser().parseFromString(source, 'text/html')
    const folder = root.folder(path.slice(0, -baseName(path).length))
    if (folder) await embedImages(doc, folder, notes)
    restyle(doc)
    convertFormulas(doc)

    return (name: string, keepTitle = false): string => {
        const section = doc.querySelector(`.problem-statement .${name}`)
        if (!section) return ''
        const title = section.querySelector('.section-title')
        const heading = doc.createElement('h3')
        heading.textContent = title?.textContent ?? ''
        title?.remove()
        return sanitizeHtml((keepTitle ? heading.outerHTML : '') + section.innerHTML).trim()
    }
}

// The form holds one sample. The others are shown above the note, which may explain them.
function exampleHtml(n: number, input: string, output: string): string {
    const block = document.createElement('pre')
    const pre = (text: string) => {
        block.textContent = text
        return block.outerHTML
    }
    return `<h3>Example ${n}</h3><p>Input</p>${pre(input)}<p>Output</p>${pre(output)}`
}

interface Sample {
    name: string
    input: string
    output: string
}

/** The tests as 1.in/1.out, 2.in/2.out and so on, with the ones the statement shows. */
async function readTests(root: JSZip, testset: Element, fileName: string): Promise<{ zip: TestCaseZip; samples: Sample[] } | { error: string }> {
    const tests = [...testset.querySelectorAll('tests > test')]
    if (!tests.length) return { error: `${fileName} has no tests.` }

    const fileOf = (kind: 'input' | 'answer', n: number) =>
        root.file(pathOf(textOf(testset, `${kind}-path-pattern`), n))?.async('uint8array')
    const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes)
    const archive = new JSZip()
    const samples: Sample[] = []
    for (const [i, test] of tests.entries()) {
        const name = String(i + 1)
        const [input, output] = await Promise.all([fileOf('input', i + 1), fileOf('answer', i + 1)])
        if (!input || !output)
            return { error: `Test ${name} isn't in ${fileName}. Download the full package from Polygon: only that one holds every test.` }
        archive.file(`${name}.in`, withLineFeeds(input))
        archive.file(`${name}.out`, withLineFeeds(output))
        if (test.getAttribute('sample') === 'true')
            samples.push({ name, input: decode(withLineFeeds(input)), output: decode(withLineFeeds(output)) })
    }
    const blob = await archive.generateAsync({ type: 'blob', compression: 'DEFLATE' })
    const zip = await readTestCaseZip(new File([blob], fileName, { type: 'application/zip' }))
    return 'error' in zip ? zip : { zip, samples }
}

/** The checker's source; null when the package has none and outputs are compared. */
async function readChecker(root: JSZip, xml: Document, fileName: string): Promise<{ checker: Uint8Array | null } | { error: string }> {
    const source = xml.querySelector('assets > checker > source')
    if (!source) return { checker: null }
    const type = source.getAttribute('type') ?? ''
    if (!type.startsWith('cpp'))
        return { error: `The checker of ${fileName} is written in ${type || 'another language'}. This judge runs C++ checkers only.` }
    const checker = await root.file(source.getAttribute('path') ?? '')?.async('uint8array')
    return checker ? { checker } : { error: `${fileName} doesn't hold its checker. Download the full package from Polygon.` }
}

/** The fields of the form, from the statement in the preferred language. */
async function readProblem(root: JSZip, xml: Document, testset: Element, samples: Sample[], notes: string[]) {
    const statements = [...xml.querySelectorAll('statements > statement[type="text/html"]')]
    const names = [...xml.querySelectorAll('names > name')]
    const inLanguage = (elements: Element[], language?: string | null) => elements.find((e) => e.getAttribute('language') === language)
    const chosen = PREFERRED_LANGUAGES.map((language) => inLanguage(statements, language)).find(Boolean) ?? statements[0]
    if (!chosen) notes.push('The package has no HTML statement. Write it in the form.')
    const section = await readStatement(root, chosen?.getAttribute('path') ?? '', notes)
    const tags = [...xml.querySelectorAll('tags > tag')].map((tag) => slugFromTitle(tag.getAttribute('value') ?? ''))

    return {
        title: (inLanguage(names, chosen?.getAttribute('language')) ?? names[0])?.getAttribute('value'),
        problemSlug: slugFromTitle(xml.documentElement.getAttribute('short-name') ?? ''),
        description: section('legend') + section('scoring', true),
        timeLimit: Number(textOf(testset, 'time-limit')),
        memoryLimit: Math.ceil(Number(textOf(testset, 'memory-limit')) / 1024 / 1024),
        inputDescription: section('input-specification'),
        outputDescription: section('output-specification'),
        sampleInput: samples[0]?.input,
        sampleOutput: samples[0]?.output,
        hint: samples.slice(1).map((s, i) => exampleHtml(i + 2, s.input, s.output)).join('') + section('note'),
        tags: [...new Set(tags)].filter((tag) => tag && tag.length <= MAX_TAG_LENGTH).slice(0, MAX_TAGS),
    }
}

/** Reads a Polygon package into what the create form needs; null when the file is something else. */
export async function readPolygonPackage(file: File): Promise<PolygonPackage | { error: string } | null> {
    const opened = await openPolygon(file)
    if (!opened) return null
    const { root } = opened
    const xml = new DOMParser().parseFromString(await opened.xml.async('string'), 'text/xml')
    const judging = xml.querySelector('judging')
    const testset = judging?.querySelector('testset[name="tests"]') ?? judging?.querySelector('testset')
    if (xml.querySelector('parsererror') || !judging || !testset)
        return { error: `The problem.xml in ${file.name} can't be read. Download the package from Polygon again.` }
    if (xml.querySelector('assets > interactor'))
        return { error: `${file.name} is an interactive problem, which this judge can't run yet.` }

    const checked = await readChecker(root, xml, file.name)
    if ('error' in checked) return checked
    const cases = await readTests(root, testset, file.name)
    if ('error' in cases) return cases

    const notes: string[] = []
    const problem = await readProblem(root, xml, testset, cases.samples, notes)
    const files = ['input-file', 'output-file'].map((name) => judging.getAttribute(name)).filter(Boolean)
    if (files.length)
        notes.push(`The problem uses files (${files.join(', ')}). Here programs read standard input and write standard output: say so in the statement.`)
    const points = readPoints(testset)
    if (!points) notes.push('The points were left out: this judge takes whole points from 0 to 1000. Set them once the problem is created.')
    if (testset.querySelector('groups dependency'))
        notes.push('Some test groups depend on others. Here each subtask is scored on its own.')

    return {
        problem,
        zip: { ...cases.zip, samples: cases.samples.map((s) => s.name), points: points ?? {} },
        checker: checked.checker,
        notes,
    }
}
