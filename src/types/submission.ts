import type { BaseModel } from '@/types/common'
import type { Language } from '@/types/language'

export interface SubmissionRequest {
    sourceCode: string
    languageIdentifier: string
    problemSlug: string
    /** The running contest this counts for; left out for practice. */
    contestSlug?: string
}

/**
 * A run: the code against the sample case and the reader's own cases, judged like a submission but never stored or
 * counted. `expectedOutput` is absent on a custom case, which is then judged only for errors and limits.
 */
export interface RunRequest {
    sourceCode: string
    languageIdentifier: string
    problemSlug: string
    contestSlug?: string
    cases: RunCase[]
}

export interface RunCase {
    input: string
    expectedOutput?: string
}

/** One case's outcome, in the order the cases were sent. `result` uses the SubmissionResult codes. */
export interface RunCaseResult {
    result: number
    output: string | null
    cpuTime: number | null
    memory: number | null
    /** The compiler's or runtime's message, when there is one. */
    errorMessage?: string | null
}

export interface RunResponse {
    /** Set when the whole run stopped before any case (a compile error): the per-case list is then empty. */
    result?: number | null
    errorMessage?: string | null
    cases: RunCaseResult[]
}

export interface TestCaseResult {
    name: string
    result: number
    cpuTime: number | null
    realTime: number | null
    memory: number | null
    sample: boolean
    /** Only on a problem with points. */
    points?: number | null
    subtask?: number | null
    // Present only for sample (open) rows; hidden rows never carry them.
    input?: string | null
    expectedOutput?: string | null
    actualOutput?: string | null
}

export interface Submission extends BaseModel {
    userId: number
    sourceCode: string
    status: number
    result: number
    errorMessage: string
    cpuTime: number
    memory: number
    /** Points earned of maxScore; both null when the problem has no points. */
    score?: number | null
    maxScore?: number | null
    details: TestCaseResult[] | null
    language: Language
    problemSlug: string
}

/** One row of the admin search: no source and no per-test details. */
export interface SubmissionListItem {
    id: string
    createdAt: string
    /** Null on rows copied from the monolith. */
    userId: string | null
    /** Null when the user is unknown to identity. */
    username: string | null
    problemSlug: string
    /** The language's name. */
    language: string
    status: number
    cpuTime: number | null
    memory: number | null
    score?: number | null
    maxScore?: number | null
}

/** The admin search's filters; `result` is a status code, `from` and `to` are inclusive ISO dates (yyyy-mm-dd). */
export interface SubmissionSearchParams {
    problemSlug?: string
    username?: string
    result?: number
    from?: string
    to?: string
    page?: number
    size?: number
}

export enum SubmissionResult {
    COMPILE_ERROR = -2,
    WRONG_ANSWER = -1,
    SUCCESS = 0,
    TIME_LIMIT_EXCEEDED = 1,
    REAL_TIME_LIMIT_EXCEEDED = 2,
    MEMORY_LIMIT_EXCEEDED = 3,
    RUNTIME_ERROR = 4,
    SYSTEM_ERROR = 5,
    PENDING = 6,
    JUDGING = 7,
    PARTIALLY_ACCEPTED = 8,
}

export const getSubmissionStatus = (status: number): string => {
    const map: Record<number, string> = {
        [SubmissionResult.COMPILE_ERROR]: 'CE',
        [SubmissionResult.WRONG_ANSWER]: 'WA',
        [SubmissionResult.SUCCESS]: 'AC',
        [SubmissionResult.TIME_LIMIT_EXCEEDED]: 'TLE',
        [SubmissionResult.REAL_TIME_LIMIT_EXCEEDED]: 'TLE',
        [SubmissionResult.MEMORY_LIMIT_EXCEEDED]: 'MLE',
        [SubmissionResult.RUNTIME_ERROR]: 'RE',
        [SubmissionResult.SYSTEM_ERROR]: 'SE',
        [SubmissionResult.PENDING]: 'Pending',
        [SubmissionResult.JUDGING]: 'Judging',
        [SubmissionResult.PARTIALLY_ACCEPTED]: 'PA',
    }
    return map[status] || 'Unknown'
}

export const isTerminalStatus = (status: number): boolean =>
    status !== SubmissionResult.PENDING && status !== SubmissionResult.JUDGING

/** One of two alike solutions. Its code is read by submission id. */
export interface SimilaritySide {
    submissionId: string
    userId: string
    /** Null when identity does not know the user or is down. */
    username: string | null
    language: string
}

export interface SimilarityPair {
    percent: number
    left: SimilaritySide
    right: SimilaritySide
}

export interface SimilarityReport {
    /** Contestants compared, by their last accepted solution. */
    compared: number
    /** Solutions left out: too short to tell anything. */
    tooShort: number
    /** Whether there were more solutions than one report compares. */
    truncated: boolean
    /** The most alike first. */
    pairs: SimilarityPair[]
}
