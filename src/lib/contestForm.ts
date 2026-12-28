// The admin contest form. Times are edited as datetime-local values (the reader's time zone, to the minute) and sent as
// ISO instants. The server stores whole seconds and compares an edit's start with the stored one, so a time the user
// did not touch goes back exactly as the server returned it.
import type { ContestEnrollment, ContestPayload, ContestStatus } from '@/types/contest'

export interface ContestForm {
    slug: string
    title: string
    description: string
    /** datetime-local value, e.g. "2026-10-20T09:00". */
    startsLocal: string
    endsLocal: string
    status: ContestStatus
    problemSlugs: string[]
    enrollment: ContestEnrollment
    /** Only for a PASSWORD contest; empty on an edit keeps the current one. */
    password: string
    /** Whole minutes before the end, as typed; empty never freezes the scoreboard. */
    freezeMinutes: string
}

/** Where an edit started, as the server returned it. */
export interface ContestOriginal {
    startsAt: string
    endsAt: string
    problemSlugs: string[]
    enrollment: ContestEnrollment
    freezeAt: string | null
}

export const MAX_CONTEST_PROBLEMS = 26
const SLUG = /^[a-z0-9-]{3,64}$/
// Printable ASCII, as the server takes it: BCrypt reads 72 bytes, and an accent can be typed two ways.
const PASSWORD = /^[ -~]{4,64}$/

/** A problem's label from its position: A, B, C and so on. */
export function labelFor(index: number): string {
    return String.fromCharCode(65 + index)
}

const pad = (n: number) => String(n).padStart(2, '0')

/** An ISO instant as a datetime-local value in the reader's time zone (seconds are dropped). */
export function isoToLocal(iso: string): string {
    const d = new Date(iso)
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** How long before the end the scoreboard freezes, as the form shows it; empty for never. */
export function freezeMinutesOf(contest: { endsAt: string; freezeAt: string | null }): string {
    return contest.freezeAt === null ? '' : String(Math.floor((Date.parse(contest.endsAt) - Date.parse(contest.freezeAt)) / 60_000))
}

/**
 * The first thing to fix, or null. `hasPassword`: the contest has a password already, so the field may stay empty.
 * `problemsHidden`: an edit by a caller who cannot see the contest's problems yet
 * (contest:update without problem:update, before the start); the list then stays as it is and is not checked.
 */
export function validateContestForm(
    form: ContestForm,
    mode: 'create' | 'edit',
    { problemsHidden = false, hasPassword = false }: { problemsHidden?: boolean; hasPassword?: boolean } = {},
): string | null {
    if (mode === 'create' && !SLUG.test(form.slug)) return 'Use 3 to 64 lowercase letters, digits or hyphens for the slug'
    if (!form.title.trim()) return 'Enter a title'
    if (!form.startsLocal || !form.endsLocal) return 'Choose a start and an end time'
    if (!(Date.parse(form.endsLocal) > Date.parse(form.startsLocal))) return 'The end must be after the start'
    if (form.enrollment === 'PASSWORD') {
        if (!form.password && !hasPassword) return 'Enter a password for this contest'
        if (form.password && !PASSWORD.test(form.password)) return 'Use 4 to 64 letters, digits or symbols without accents for the password'
    }
    const freeze = form.freezeMinutes.trim()
    if (freeze && !/^\d{1,6}$/.test(freeze)) return 'Enter the freeze in whole minutes, or leave it empty'
    if (Number(freeze) * 60_000 > Date.parse(form.endsLocal) - Date.parse(form.startsLocal)) return 'The scoreboard cannot freeze before the contest starts'
    const count = form.problemSlugs.length
    if (!problemsHidden && (count < 1 || count > MAX_CONTEST_PROBLEMS)) return `Add 1 to ${MAX_CONTEST_PROBLEMS} problems`
    return null
}

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((s, i) => s === b[i])

/**
 * The request body. On create (no `original`) everything goes. On an edit, a time still showing the original value is
 * sent back as the server returned it, the problem list goes only when it changed, and the slug (fixed) is left out.
 */
export function toPayload(form: ContestForm, original?: ContestOriginal): ContestPayload {
    const time = (local: string, iso?: string) => (iso !== undefined && local === isoToLocal(iso) ? iso : new Date(local).toISOString())
    const payload: ContestPayload = {
        title: form.title.trim(),
        description: form.description,
        startsAt: time(form.startsLocal, original?.startsAt),
        endsAt: time(form.endsLocal, original?.endsAt),
        status: form.status,
    }
    if (form.enrollment === 'PASSWORD' && form.password) payload.password = form.password
    const freezeMinutes = Number(form.freezeMinutes)
    if (!original) return { slug: form.slug, ...payload, problemSlugs: [...form.problemSlugs], enrollment: form.enrollment, freezeMinutes }
    if (!sameList(form.problemSlugs, original.problemSlugs)) payload.problemSlugs = [...form.problemSlugs]
    // The kind goes only when it changed: the server locks it once the contest has started.
    if (form.enrollment !== original.enrollment) payload.enrollment = form.enrollment
    // The freeze too: once it has begun the server refuses a change.
    if (freezeMinutes !== Number(freezeMinutesOf(original))) payload.freezeMinutes = freezeMinutes
    return payload
}
