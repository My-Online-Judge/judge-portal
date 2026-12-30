import JSZip from 'jszip'

/** A zip of test cases, read before it is sent. */
export interface TestCaseZip {
    file: File
    /** The cases it holds, by base name in number order: "1" is 1.in with 1.out. */
    cases: string[]
    /** Files the judge does not use: no partner, or another extension. */
    ignored: string[]
    /** The cases shown to solvers, when the zip is a problem package that names them. */
    samples?: string[]
    /** Points and subtasks by case name, as the package gives them: the server checks them. */
    points?: Record<string, unknown>
}

// The server's limits (problem-service FileUtil and its multipart limit).
const MAX_ZIP_BYTES = 50 * 1024 * 1024
const MAX_ENTRIES = 1000

export const baseName = (path: string) => path.split(/[\\/]/).pop() ?? ''

// macOS adds a "._1.in" beside "1.in" in a __MACOSX folder. The server would pair them into cases of their own.
const isMacMetadata = (path: string) => /(^|[\\/])__MACOSX[\\/]/.test(path) || /^\._|^\.DS_Store$/.test(baseName(path))

async function openZip(file: File): Promise<JSZip | null> {
    try {
        return await JSZip.loadAsync(file)
    } catch {
        return null // cut off, encrypted or not a zip: the caller says so
    }
}

/**
 * Reads the names in a zip and pairs them as the server does: by file name, in any folder. The server creates a problem
 * without a single case when nothing pairs, so that is refused here.
 */
export async function readTestCaseZip(file: File): Promise<TestCaseZip | { error: string }> {
    if (!file.name.toLowerCase().endsWith('.zip')) return { error: `${file.name} isn't a .zip.` }
    if (file.size > MAX_ZIP_BYTES) return { error: `${file.name} is larger than 50 MB.` }
    const zip = await openZip(file)
    if (!zip) return { error: `${file.name} can't be read. Zip the files again without a password.` }

    const files = Object.values(zip.files).filter((f) => !f.dir && baseName(f.name))
    const metadata = files.filter((f) => isMacMetadata(f.name))
    const names = files.filter((f) => !isMacMetadata(f.name)).map((f) => baseName(f.name))
    if (names.length > MAX_ENTRIES) return { error: `${file.name} holds more than ${MAX_ENTRIES} files.` }

    const all = new Set(names)
    const twice = names.find((name, i) => names.indexOf(name) !== i)
    if (twice) return { error: `${file.name} holds ${twice} twice. Folders don't separate cases: give each file its own name.` }

    const cases = names
        .filter((name) => name.endsWith('.in') && all.has(name.replace(/\.in$/, '.out')))
        .map((name) => name.slice(0, -'.in'.length))
        .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    if (!cases.length) return { error: `${file.name} has no pair such as 1.in with 1.out.` }

    const used = new Set(cases.flatMap((name) => [`${name}.in`, `${name}.out`]))
    const ignored = names.filter((name) => !used.has(name))
    if (!metadata.length) return { file, cases, ignored }

    metadata.forEach((f) => zip.remove(f.name))
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
    return { file: new File([blob], file.name, { type: 'application/zip' }), cases, ignored }
}

export interface FilePreview {
    /** The start of the file, at most PREVIEW_BYTES of it. */
    text: string
    size: number
}
export interface TestCasePreview {
    name: string
    input: FilePreview
    output: FilePreview
}

export const PREVIEW_BYTES = 2000

/** The cases of a zip one by one, so that a large zip shows its first cases at once and never sits in memory whole. */
export async function* previewTestCases({ file, cases }: TestCaseZip): AsyncGenerator<TestCasePreview> {
    const zip = await JSZip.loadAsync(file)
    const byName = new Map(Object.values(zip.files).filter((f) => !f.dir).map((f) => [baseName(f.name), f]))
    const preview = async (name: string): Promise<FilePreview> => {
        const bytes = (await byName.get(name)?.async('uint8array')) ?? new Uint8Array()
        return { text: new TextDecoder().decode(bytes.subarray(0, PREVIEW_BYTES)), size: bytes.length }
    }
    for (const name of cases) yield { name, input: await preview(`${name}.in`), output: await preview(`${name}.out`) }
}
