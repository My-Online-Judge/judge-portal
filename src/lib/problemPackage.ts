import JSZip from 'jszip'
import type { ProblemFormValue } from '@/components/admin/problem/ProblemFormFields.vue'
import { readPolygonPackage } from '@/lib/polygonPackage'
import { slugFromTitle } from '@/lib/problemForm'
import { baseName, readTestCaseZip, type TestCaseZip } from '@/lib/testCaseZip'
import type { CreateProblemPayload } from '@/types/problem'

// The package format of problem-service (ProblemPackage, ProblemPackageService).
const SCHEMA_VERSION = 1
const PROBLEM_JSON = 'problem.json'
const CHECKER_FILE = 'spj.cpp'
const CASE_NAME = /^[A-Za-z0-9_-]{1,64}$/

/** A problem package read into the create form: nothing is sent until the admin creates the problem. */
export interface ProblemPackage {
    problem: ProblemFormValue
    zip: TestCaseZip
    /** The source of its spj.cpp, when a checker judges it. */
    checker: Uint8Array | null
    /** What the admin has to look at in a package from elsewhere. */
    notes: string[]
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
const text = (value: unknown): string => (typeof value === 'string' ? value : '')
const strings = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []

const fileIn = (zip: JSZip, name: string) => Object.values(zip.files).find((f) => !f.dir && baseName(f.name) === name)

// A status is the stored value or the constant's name, as the server reads it. Only a package that says so, or says
// nothing, starts as Active.
const isActive = (status: unknown): boolean => status == null || ['1', 'ACTIVE'].includes(String(status).trim())

// What the package leaves out stays empty, so the form asks for it.
const toForm = (p: Record<string, unknown>): ProblemFormValue => ({
    title: text(p.title),
    problemSlug: text(p.problemSlug).trim() || slugFromTitle(text(p.title)),
    subject: text(p.subject),
    description: text(p.description),
    timeLimit: Number(p.timeLimit) || '',
    memoryLimit: Number(p.memoryLimit) || '',
    hardnessLevel: [1, 2, 3].find((level) => level === Number(p.hardnessLevel)) ?? 0,
    inputDescription: text(p.inputDescription),
    outputDescription: text(p.outputDescription),
    sampleInput: text(p.sampleInput),
    sampleOutput: text(p.sampleOutput),
    hint: text(p.hint),
    status: isActive(p.status) ? 1 : 0,
    tags: strings(p.tags),
})

const parseJson = (source: string): unknown => {
    try {
        return JSON.parse(source)
    } catch {
        return null // not JSON: the caller says so
    }
}

/** Reads a package of this judge or of Polygon. */
export async function readProblemPackage(file: File): Promise<ProblemPackage | { error: string }> {
    const polygon = await readPolygonPackage(file)
    if (polygon) return 'error' in polygon ? polygon : { ...polygon, problem: toForm(polygon.problem) }

    const cases = await readTestCaseZip(file)
    if ('error' in cases) return cases

    const zip = await JSZip.loadAsync(cases.file)
    const entry = fileIn(zip, PROBLEM_JSON)
    if (!entry) return { error: `${file.name} has no problem.json. For test cases alone, use Upload .zip under Test cases.` }
    const pkg = parseJson(await entry.async('string'))
    if (!isRecord(pkg) || !isRecord(pkg.problem)) return { error: `The problem.json in ${file.name} can't be read. Export the problem again.` }
    if (pkg.schemaVersion !== SCHEMA_VERSION) return { error: `${file.name} uses a package version this judge doesn't support.` }

    const samples = strings(pkg.samples)
    const points = isRecord(pkg.points) ? pkg.points : {}
    return {
        problem: toForm(pkg.problem),
        zip: {
            ...cases,
            ignored: cases.ignored.filter((name) => name !== PROBLEM_JSON && name !== CHECKER_FILE),
            samples: cases.cases.filter((name) => samples.includes(name)),
            points: Object.fromEntries(cases.cases.filter((name) => Object.hasOwn(points, name)).map((name) => [name, points[name]])),
        },
        checker: (await fileIn(zip, CHECKER_FILE)?.async('uint8array')) ?? null,
        notes: [],
    }
}

/**
 * The package to import for a problem as it stands in the form. The test cases keep their names, or are all numbered
 * when one has a name the import would skip.
 */
export async function buildProblemPackage(
    problem: CreateProblemPayload,
    cases: TestCaseZip,
    checker: Uint8Array | null,
): Promise<File> {
    const source = await JSZip.loadAsync(cases.file)
    const keepNames = cases.cases.every((name) => CASE_NAME.test(name))
    const nameOf = (name: string) => (keepNames ? name : String(cases.cases.indexOf(name) + 1))

    const pkg = new JSZip()
    const samples = (cases.samples ?? []).map(nameOf)
    const points = Object.fromEntries(Object.entries(cases.points ?? {}).map(([name, value]) => [nameOf(name), value]))
    pkg.file(PROBLEM_JSON, JSON.stringify({ schemaVersion: SCHEMA_VERSION, problem, samples, points }))
    if (checker) pkg.file(CHECKER_FILE, checker)
    for (const name of cases.cases) {
        for (const extension of ['.in', '.out']) {
            const entry = fileIn(source, name + extension)
            if (entry) pkg.file(`testcases/${nameOf(name)}${extension}`, entry.async('uint8array'))
        }
    }
    const blob = await pkg.generateAsync({ type: 'blob', compression: 'DEFLATE' })
    return new File([blob], `${problem.problemSlug}.zip`, { type: 'application/zip' })
}
