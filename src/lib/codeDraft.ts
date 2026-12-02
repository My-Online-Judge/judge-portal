/**
 * The editor keeps one draft per account, problem and language. The most recently edited draft opens first.
 * `owner` is the signed-in user's id, null when signed out. Storage that throws
 * (private mode, a full quota) only means no draft.
 */
export interface CodeDraft {
    languageIdentifier: string
    code: string
    /** Epoch ms of the last save. */
    savedAt: number
}

type Owner = string | null | undefined

const PREFIX = 'oj:draft:'
const keyOf = (owner: Owner, problemSlug: string) => `${PREFIX}${owner || 'guest'}:${problemSlug}`

function parse(raw: string | null): CodeDraft[] {
    if (!raw) return []
    try {
        const data: unknown = JSON.parse(raw)
        // Older versions stored a single draft object.
        const entries = Array.isArray(data) ? data : [data]
        return entries.flatMap((draft: Partial<CodeDraft> | null) => {
            if (typeof draft?.code !== 'string' || typeof draft.languageIdentifier !== 'string') return []
            return [{ code: draft.code, languageIdentifier: draft.languageIdentifier, savedAt: Number(draft.savedAt) || 0 }]
        })
    } catch {
        return []
    }
}

export function readDraft(owner: Owner, problemSlug: string, languageIdentifier?: string): CodeDraft | null {
    if (!problemSlug) return null
    try {
        // Earlier versions kept one draft per problem for every account of the browser: it is someone's, maybe not this reader's.
        localStorage.removeItem(`${PREFIX}${problemSlug}`)
        const key = keyOf(owner, problemSlug)
        let drafts = parse(localStorage.getItem(key))
        // Code typed signed out goes to whoever signs in next: Submit asks to sign in, and the sign-in comes back here.
        if (drafts.length === 0 && owner) {
            const guestKey = keyOf(null, problemSlug)
            drafts = parse(localStorage.getItem(guestKey))
            if (drafts.length) {
                localStorage.setItem(key, JSON.stringify(drafts))
                localStorage.removeItem(guestKey)
            }
        }
        return (languageIdentifier === undefined
            ? drafts[0]
            : drafts.find((draft) => draft.languageIdentifier === languageIdentifier)) ?? null
    } catch {
        return null
    }
}

/** Saves or clears the draft for a language. True when the browser kept the code. */
export function writeDraft(owner: Owner, problemSlug: string, languageIdentifier: string, code: string, now = Date.now()): boolean {
    if (!problemSlug) return false
    try {
        const key = keyOf(owner, problemSlug)
        const drafts = parse(localStorage.getItem(key)).filter((draft) => draft.languageIdentifier !== languageIdentifier)
        const hasCode = code.trim() !== ''
        if (hasCode) drafts.unshift({ languageIdentifier, code, savedAt: now })
        if (drafts.length) localStorage.setItem(key, JSON.stringify(drafts))
        else localStorage.removeItem(key)
        return hasCode
    } catch {
        return false
    }
}
