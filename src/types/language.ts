import type { BaseModel } from "@/types/common"

export interface Language extends BaseModel {
    id: string
    name: string
    identifier: string
    extension: string
    compileCommand: string
    runCommand: string
    seccompRule: string
    srcName: string
    exeName: string
    compileMaxMemory: number
    maxMemory: number
    editorFormat: string
    disabled: boolean
}

/** What an admin may change. The run command is fixed: it holds the sandbox rules. */
export interface UpdateLanguagePayload {
    disabled: boolean
    /** Null for a language without a compile step. */
    compileCommand: string | null
    /** Bytes; -1 is no limit. Null for a language without a compile step. */
    compileMaxMemory: number | null
}
