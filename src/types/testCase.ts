// List row: metadata plus short previews; full content comes from GET …/{id}.
export interface TestCaseSummary {
    id: string
    name: string
    sample: boolean
    inputSize: number
    outputSize: number
    inputPreview: string
    outputPreview: string
    points: number
    /** Null for a test that earns its own points. */
    subtask: number | null
}

/** What a save sends for one test: whole numbers, 0 to 1000 points and a subtask from 1 to 100. */
export interface TestCasePoints {
    points: number
    subtask: number | null
}

export interface TestCase {
    id: string
    name: string
    sample: boolean
    input: string
    output: string
}
